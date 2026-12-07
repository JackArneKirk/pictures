package com.example.demo.model.DTO;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@AllArgsConstructor
public class UploadedPhotoDTO {

    private long photoID;
    private String fileName;
    private String filePath;
    private String thumbnailPath;
}
