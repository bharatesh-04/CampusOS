FROM maven:3.9.15-eclipse-temurin-25 AS build
WORKDIR /workspace
COPY pom.xml .
COPY src src
RUN mvn -B -ntp dependency:go-offline && mvn -B -ntp -DskipTests package

FROM eclipse-temurin:25-jre
RUN useradd --create-home --uid 10001 campusos
WORKDIR /app
COPY --from=build --chown=campusos:campusos /workspace/target/campusos-api-*.jar app.jar
USER 10001
EXPOSE 8080
ENTRYPOINT ["java","-XX:MaxRAMPercentage=75","-Djava.security.egd=file:/dev/./urandom","-jar","app.jar"]
