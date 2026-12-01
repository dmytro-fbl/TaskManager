using DbUp;

namespace TaskManager.API.Infrastructure
{
    public static class DatabaseMigrator
    {
        public static void Migrate(string connectionString, ILogger logger)
        {
            EnsureDatabase.For.PostgresqlDatabase(connectionString);

            var upgrader = DeployChanges.To
                .PostgresqlDatabase(connectionString)
                .WithScriptsEmbeddedInAssembly(typeof(DatabaseMigrator).Assembly)
                .WithTransactionPerScript()
                .LogToConsole()
                .Build();

            var result = upgrader.PerformUpgrade();
            if (!result.Successful)
            {
                logger.LogError(result.Error, "Database migration failed");
                throw result.Error;
            }

            logger.LogInformation("Database migrations are up to date");
        }
    }
}
