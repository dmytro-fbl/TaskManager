FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

COPY ["backend/TaskManager.API/TaskManager.API.csproj", "backend/TaskManager.API/"]
RUN dotnet restore "backend/TaskManager.API/TaskManager.API.csproj"

COPY backend/TaskManager.API/ backend/TaskManager.API/
RUN dotnet publish "backend/TaskManager.API/TaskManager.API.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080

COPY --from=build /app/publish .
USER $APP_UID
ENTRYPOINT ["dotnet", "TaskManager.API.dll"]
