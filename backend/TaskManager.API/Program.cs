using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using System.Text;
using TaskManager.API.DTOs.Dashboard;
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
                        ValidAudience = builder.Configuration["Jwt:Audience"]
                    };
                });

            // 4. Authorization
            builder.Services.AddAuthorization();

            // 5. GraphQL
            builder.Services
                .AddGraphQLServer()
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

                .AddTypeExtension<WorklogMutations>()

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

            builder.Services.AddScoped<ITokenService, TokenService>();
            builder.Services.AddScoped<IAuthService, AuthService>();
            builder.Services.AddScoped<ITaskCommentService, TaskCommentService>();
            builder.Services.AddScoped<IAccessService, AccessService>();

            var app = builder.Build();

            app.UseHttpsRedirection();
            app.UseCors("AllowReact");
            app.UseAuthentication();
            app.UseAuthorization();

            app.MapGraphQL();

            Console.OutputEncoding = System.Text.Encoding.UTF8;
            try
            {
                using var connection = new NpgsqlConnection(connectionString);
                connection.Open();

                using var command = new NpgsqlCommand("SELECT 1", connection);
                var result = command.ExecuteScalar();

                Console.WriteLine($"PostgreSQL працює! Результат: {result}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Помилка підключення: {ex.Message}");
            }

            app.Run();
        }
    }
}