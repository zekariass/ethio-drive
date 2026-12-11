package com.habeshadrive.theorytest.module.admin.dto.request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateJurisdictionLanguageRequest {

    private Boolean isPrimary;

    private Boolean isActive;

    private Boolean isPublic;
}
