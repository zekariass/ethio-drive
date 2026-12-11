package com.habeshadrive.theorytest.module.assessment.repository;

import com.habeshadrive.theorytest.module.assessment.domain.MockTestItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MockTestItemRepository extends JpaRepository<MockTestItem, Long> {
    List<MockTestItem> findByMockTestIdOrderByQuestionOrder(Long mockTestId);
    Optional<MockTestItem> findByMockTestIdAndQuestionId(Long mockTestId, Long questionId);
    void deleteByMockTestId(Long mockTestId);
    
    // Alias methods for service compatibility
    default List<MockTestItem> findByMockTestIdOrderByOrderAsc(Long mockTestId) {
        return findByMockTestIdOrderByQuestionOrder(mockTestId);
    }
    
    default Optional<MockTestItem> findByIdAndMockTestId(Long itemId, Long mockTestId) {
        return findById(itemId).filter(item -> item.getMockTest().getId().equals(mockTestId));
    }
}
