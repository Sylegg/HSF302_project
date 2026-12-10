package vn.edu.hsf302.pickleball.entity.booking;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

/**
 * Entities store absolute moments as {@link Instant} mapped to DATETIME2(3) (UTC). With
 * hibernate.jdbc.time_zone=UTC a LocalDateTime field would be shifted by the JVM offset, so the entity API
 * keeps LocalDateTime (UTC wall clock, the convention of the JDBC code) and converts at the boundary.
 */
final class Utc {
    private Utc() {}

    static Instant in(LocalDateTime utc) { return utc == null ? null : utc.toInstant(ZoneOffset.UTC); }

    static LocalDateTime out(Instant instant) { return instant == null ? null : LocalDateTime.ofInstant(instant, ZoneOffset.UTC); }
}
