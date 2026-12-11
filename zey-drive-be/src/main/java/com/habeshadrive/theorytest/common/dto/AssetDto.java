package com.habeshadrive.theorytest.common.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.*;

import java.io.Serializable;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AssetDto implements Serializable {

    private String alt;

    private String url;

    private Long size;

    private String type;

    private Integer order;

    private String caption;

    private String filename;

    @JsonProperty("uploadedAt")
    private String uploadedAt;

    @JsonProperty("contentType")
    private String contentType;
}
