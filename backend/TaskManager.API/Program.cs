using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using System.Text;
using System.Threading.RateLimiting;
using TaskManager.API.DTOs.Dashboard;
using TaskManager.API.Extensions;
using TaskManager.API.GraphQL.DataLoaders;
using TaskManager.API.GraphQL.Extensions;
using TaskManager.API.Infrastructure;
using TaskManager.API.GraphQL.Mutations;
using TaskManager.API.GraphQL.Mutations.Projects;
using TaskManager.API.GraphQL.Mutations.Tasks;
using TaskManager.API.GraphQL.Queries;
using TaskManager.API.Repositories;
using TaskManager.API.Repositories.CommentsRepository;
using TaskManager.API.Repositories.ProjectsRepository;
using TaskManager.API.Repositories.TaskCommentsRepository;
using TaskManager.API.Repositories.TasksRepository;
using TaskManager.API.Services;
using TaskManager.API.Services.TaskServices;

namespace TaskManager.API
{
    public class Program
    {
        public static void Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            // 1. CORS
            builder.Services.AddCors(options =>
            {
                options.AddPolicy("AllowReact", policy =>
                {
                    var allowedOrigins = builder.Configuration
                        .GetSection("Cors:AllowedOrigins")
                        .Get<string[]>() ?? Array.Empty<string>();

                    policy.WithOrigins(allowedOrigins)
                        .AllowAnyHeader()
                        .AllowAnyMethod();
                });
            });

            // 2. DB
            DapperConfig.Configure();
            var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
            if (string.IsNullOrWhiteSpace(connectionString))
            {
                throw new InvalidOperationException("ConnectionStrings:DefaultConnection is missing.");
            }

            builder.Services.AddNpgsqlDataSource(connectionString);

            // 3. Authentication (ОБОВ'ЯЗКОВО перед GraphQL)
            var jwtSecretKey = builder.Configuration["Jwt:Key"];

            if (string.IsNullOrWhiteSpace(jwtSecretKey) || jwtSecretKey == "SET_VIA_USER_SECRETS" || Encoding.UTF8.GetByteCount(jwtSecretKey) < 32)
            {
                throw new InvalidOperationException(
                    "Jwt:Key is missing or too short (min 32 bytes). Set it with: dotnet user-secrets set \"Jwt:Key\" \"<secret>\"");
            }

            builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
                .AddJwtBearer(options =>
                {
                    options.TokenValidationParameters = new TokenValidationParameters
                    {
                        ValidateIssuerSigningKey = true,
                        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecretKey)),
                        ValidateIssuer = true,
                        ValidIssuer = builder.Configuration["Jwt:Issuer"],
                        ValidateAudience = true,
                        ValidAudience = builder.Configuration["Jwt:Audience"],
                        ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                        ClockSkew = TimeSpan.FromSeconds(30)
                    };
                });

            // 4. Authorization & Rate Limiting & Health Checks
            builder.Services.Configure<ForwardedHeadersOptions>(options =>
            {
                options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            });
            builder.Services.AddAuthorization();
            builder.Services.AddHealthChecks()
                .AddCheck<PostgresHealthCheck>("postgresql");
            builder.Services.AddRateLimiter(options =>
            {
                options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
                options.AddPolicy("graphql", httpContext =>
                {
                    var partitionKey = httpContext.User.TryGetUserId(out var userId)
                        ? $"user:{userId}"
                        : $"ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";

                    return RateLimitPartition.GetFixedWindowLimiter(
                        partitionKey,
                        _ => new FixedWindowRateLimiterOptions
                        {
                            PermitLimit = 120,
                            Window = TimeSpan.FromMinutes(1),
                            QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                            QueueLimit = 0
                        });
                });
            });

            // 5. GraphQL
            builder.Services
                .AddGraphQLServer()
                .AddMaxExecutionDepthRule(10)
                .DisableIntrospection(!builder.Environment.IsDevelopment())
                .ModifyRequestOptions(opt =>
                {
                    opt.IncludeExceptionDetails = builder.Environment.IsDevelopment();
                })
                .AddAuthorization()
                .AddQueryType<Query>()
                .AddMutationType<Mutation>()

                .AddTypeExtension<UserQuery>()
                .AddTypeExtension<UserMutation>()

                .AddTypeExtension<InviteQuery>()
                .AddTypeExtension<InviteMutations>()

                .AddTypeExtension<AuthMutations>()

                .AddTypeExtension<ProjectQuery>()
                .AddTypeExtension<ProjectMutations>()

                .AddTypeExtension<TaskQuery>()
                .AddTypeExtension<TaskMutations>()

                .AddTypeExtension<TaskAssignmentMutations>()

                .AddTypeExtension<ProjectInviteMutations>()

                .AddTypeExtension<ProjectRoleMutations>()

                .AddTypeExtension<ProjectMembershipExtensions>()
                .AddDataLoader<UserByIdDataLoader>()

                .AddTypeExtension<TaskCommentQueries>()
                .AddTypeExtension<TaskCommentMutations>()

                .AddType<DashboardStatsDto>()
                .AddType<MyProjectDashboardDto>()
                .AddType<AvailableProjectDto>()
                .AddType<ManagerProjectDashboardDto>()
                .AddType<RoleHoursDto>();

            // 6. Repositories & Services
            builder.Services.AddScoped<IUserRepository, UserRepository>();
            builder.Services.AddScoped<IProjectRepository, ProjectRepository>();
            builder.Services.AddScoped<IProjectMembershipRepository, ProjectMembershipRepository>();
            builder.Services.AddScoped<IProjectRoleRepository, ProjectRoleRepository>();
            builder.Services.AddScoped<IDashboardRepository, DashboardRepository>();
            builder.Services.AddScoped<ITaskRepository, TaskRepository>();
            builder.Services.AddScoped<ITaskCommentsRepository, TaskCommentsRepository>();

            builder.Services.AddSingleton<ITokenService, TokenService>();
            builder.Services.AddScoped<IAuthService, AuthService>();
            builder.Services.AddScoped<ITaskCommentService, TaskCommentService>();
            builder.Services.AddScoped<IAccessService, AccessService>();

            var app = builder.Build();

            app.UseForwardedHeaders();
            var useHttpsRedirection = builder.Configuration.GetValue(
                "HttpsRedirection:Enabled",
                !string.Equals(Environment.GetEnvironmentVariable("DOTNET_RUNNING_IN_CONTAINER"), "true", StringComparison.OrdinalIgnoreCase));
            if (useHttpsRedirection)
            {
                app.UseHttpsRedirection();
            }

            app.UseCors("AllowReact");
            app.UseAuthentication();
            app.UseRateLimiter();
            app.UseAuthorization();

            app.MapHealthChecks("/health");
            app.MapGraphQL().RequireRateLimiting("graphql");

            try
            {
                if (builder.Configuration.GetValue("Database:RunMigrationsOnStartup", true))
                {
                    DatabaseMigrator.Migrate(connectionString, app.Logger);
                }

                var dataSource = app.Services.GetRequiredService<NpgsqlDataSource>();
                using var connection = dataSource.OpenConnection();

                using var command = new NpgsqlCommand("SELECT 1", connection);
                var result = command.ExecuteScalar();

                app.Logger.LogInformation("PostgreSQL connection verified (SELECT 1 => {Result})", result);
            }
            catch (Exception ex)
            {
                app.Logger.LogCritical(ex, "PostgreSQL startup initialization failed; aborting startup");
                throw;
            }

            app.Run();
        }
    }
}