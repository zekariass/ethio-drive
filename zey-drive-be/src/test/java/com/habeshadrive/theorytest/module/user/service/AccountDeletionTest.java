package com.habeshadrive.theorytest.module.user.service;

import com.habeshadrive.theorytest.common.storage.StorageService;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AccountDeletionTest {

    private static final UUID USER = UUID.randomUUID();

    @Mock
    private UserRepository userRepository;
    @Mock
    private AccountErasureService accountErasure;
    @InjectMocks
    private UserProfileService profiles;

    @Test
    void closesTheAccountAndErasesItsData() {
        User user = User.builder().id(USER).build();
        when(userRepository.findByIdAndDeletedAtIsNull(USER)).thenReturn(Optional.of(user));

        profiles.deleteAccount(USER);

        assertThat(user.getDeletedAt()).isNotNull();
        verify(userRepository).save(user);
        verify(accountErasure).erase(USER);
    }

    @Test
    void staysClosedWhenErasingFails() {
        when(userRepository.findByIdAndDeletedAtIsNull(USER)).thenReturn(Optional.of(User.builder().id(USER).build()));
        doThrow(new IllegalStateException("storage is down")).when(accountErasure).erase(USER);

        assertThatCode(() -> profiles.deleteAccount(USER)).doesNotThrowAnyException();
        verify(userRepository).save(any());
    }

    @Test
    void keepsTheRowsForTheNextTryWhenAPictureCannotBeDeleted() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        StorageService storage = mock(StorageService.class);
        TransactionTemplate tx = mock(TransactionTemplate.class);
        when(jdbc.queryForList(anyString(), eq(String.class), eq(USER))).thenReturn(List.of("issues/1.jpg"));
        doThrow(new IllegalStateException("storage is down")).when(storage).delete("issues/1.jpg");

        assertThatThrownBy(() -> new AccountErasureService(jdbc, storage, tx).erase(USER)).hasMessage("storage is down");
        verifyNoInteractions(tx);
    }

    @Test
    void oneFailureDoesNotStopTheNightlyJob() {
        UUID other = UUID.randomUUID();
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        StorageService storage = mock(StorageService.class);
        TransactionTemplate tx = mock(TransactionTemplate.class);
        when(jdbc.queryForList(anyString(), eq(UUID.class))).thenReturn(List.of(USER, other));
        when(jdbc.queryForList(anyString(), eq(String.class), eq(USER))).thenThrow(new IllegalStateException("bad row"));
        when(jdbc.queryForList(anyString(), eq(String.class), eq(other))).thenReturn(List.of());

        new AccountErasureService(jdbc, storage, tx).erasePending();

        verify(tx).executeWithoutResult(any());
    }
}
