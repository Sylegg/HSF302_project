package vn.edu.hsf302.pickleball.config;

import java.sql.SQLException;
import java.util.Set;
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class FoundationMigration {
    private static final Set<String> DATABASES = Set.of("HSF302_Foundation_Dev", "HSF302_Foundation_Test");

    @Bean
    FlywayMigrationStrategy foundationMigrationStrategy() {
        return flyway -> {
            try (var connection = flyway.getConfiguration().getDataSource().getConnection();
                 var statement = connection.createStatement();
                 var rows = statement.executeQuery("""
                         SELECT DB_NAME(), CONVERT(int, SERVERPROPERTY('ProductMajorVersion')),
                                compatibility_level
                         FROM sys.databases WHERE database_id = DB_ID()
                         """)) {
                if (!rows.next() || !DATABASES.contains(rows.getString(1))
                        || rows.getInt(2) < 15 || rows.getInt(3) < 150) {
                    throw new IllegalStateException("Expected a foundation dev/test database on SQL Server 2019 or later (compatibility level 150 or higher)");
                }
            } catch (SQLException error) {
                throw new IllegalStateException("Cannot verify the foundation migration database", error);
            }
            // Tạm bật để dọn migration bị thiếu file local, sau khi chạy lên thành công thì bỏ dòng này
            flyway.repair();
            flyway.migrate();
        };
    }
}