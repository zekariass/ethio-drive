package com.habeshadrive.theorytest.common.util;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Named locks held until the current transaction ends (PostgreSQL advisory transaction locks).
 * <p>
 * Use one when two requests could each read "nothing there yet" and then both write: for example two
 * payments for the same user extending the same entitlement, or two learners claiming the same receipt.
 * The second request waits at {@link #lock}, and its next query sees what the first one committed.
 * <p>
 * Take the lock before touching any row the other request may also lock, so the two never wait on each
 * other in opposite order.
 */
@Component
@RequiredArgsConstructor
public class TransactionLocks {

    private final JdbcTemplate jdbc;

    /** Waits until no other transaction holds {@code key}, then holds it until this transaction ends. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void lock(String key) {
        jdbc.queryForObject("SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(?, 0))", Integer.class, key);
    }
}
