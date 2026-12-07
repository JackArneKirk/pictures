package com.example.demo.model.DTO;

import java.util.List;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class KeywordRequestDTO {
    private List<String> keywords;
    private boolean delete;
}
