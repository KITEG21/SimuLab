# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY backend/CncAcademy.slnx ./
COPY backend/src ./src

RUN dotnet restore src/CncAcademy.Api/CncAcademy.Api.csproj
RUN dotnet publish src/CncAcademy.Api/CncAcademy.Api.csproj \
    --configuration Release \
    --output /app/publish \
    --no-restore \
    /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080 \
    DOTNET_RUNNING_IN_CONTAINER=true \
    DOTNET_NOLOGO=true

COPY --from=build /app/publish .
COPY content ./content
ENV Content__Path=/app/content
EXPOSE 8080

USER $APP_UID
ENTRYPOINT ["dotnet", "CncAcademy.Api.dll"]
