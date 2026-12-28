package com.habeshadrive.theorytest.module.support.domain;

public enum IssueStatus {
    NEW,
    IN_PROGRESS,
    RESOLVED,
    CLOSED;

    public boolean isOpen() {
        return this == NEW || this == IN_PROGRESS;
    }
}
