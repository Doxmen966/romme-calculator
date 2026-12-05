FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY src/RommeCalculator/ src/RommeCalculator/
RUN dotnet publish src/RommeCalculator/RommeCalculator.csproj -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

COPY --from=build /app/publish .

ENV ASPNETCORE_URLS=http://+:8080
ENV DataDirectory=/data

EXPOSE 8080
VOLUME ["/data"]

ENTRYPOINT ["dotnet", "RommeCalculator.dll"]
