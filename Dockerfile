FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

COPY ["backend/AssetTracker.Api/AssetTracker.Api.csproj", "backend/AssetTracker.Api/"]
RUN dotnet restore "backend/AssetTracker.Api/AssetTracker.Api.csproj"

COPY . .
WORKDIR /src/backend/AssetTracker.Api
RUN dotnet publish "AssetTracker.Api.csproj" --configuration Release --output /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .

ENV ASPNETCORE_HTTP_PORTS=10000
EXPOSE 10000
ENTRYPOINT ["dotnet", "AssetTracker.Api.dll"]
