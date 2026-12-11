package com.habeshadrive.theorytest.common.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AssetMetadata {
    private String url;
    private String alt;
    private Integer order;
    private String type;
    private String caption;
    private Long size;
    private String filename;
    private String contentType;
    private String uploadedAt;
}
