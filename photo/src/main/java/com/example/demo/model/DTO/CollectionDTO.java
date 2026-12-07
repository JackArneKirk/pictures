package com.example.demo.model.DTO;

import java.util.Set;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter 
@Setter 
@AllArgsConstructor 
@NoArgsConstructor 
public class CollectionDTO {
    private long id;
    private String name;
    Set<Long> photoIDs;
    
}
