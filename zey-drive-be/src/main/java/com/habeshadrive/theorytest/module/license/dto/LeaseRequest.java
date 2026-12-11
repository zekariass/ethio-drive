package com.habeshadrive.theorytest.module.license.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** POST /api/v1/license/lease body (CONTRACT §6). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LeaseRequest {
    /** Install id (UUID kept in SecureStore). Required. */
    private String deviceId;
    /** android | ios | web */
    private String platform;
    private String model;
    private String appVersion;
    /**
     * true = this device was signed out by the device limit and the user chose "use Zey Drive here":
     * it is reactivated and the least recently seen other device is signed out instead.
     */
    private Boolean reclaim;
}
