package com.habeshadrive.theorytest.module.device;

/** 403 DEVICE_REVOKED (CONTRACT §6): the device was signed out by the device limit or an admin. */
public class DeviceRevokedException extends RuntimeException {
    private final String reason;

    public DeviceRevokedException(String message, String reason) {
        super(message);
        this.reason = reason;
    }

    public String getReason() {
        return reason;
    }
}
