package com.habeshadrive.theorytest.module.user.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserSettingResponse {
    private Long id;
    private String settingName;
    private String settingValue;
}