import { View } from "react-native";
import { Card, Skeleton } from "@/components/ui";

interface CategoryListSkeletonProps {
  count?: number;
}

/** Placeholder topic cards while categories load. */
export function CategoryListSkeleton({ count = 4 }: CategoryListSkeletonProps) {
  return (
    <View className="gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} variant="outlined">
          <View className="flex-row items-center gap-3">
            <Skeleton width={44} height={44} radius={12} />
            <View className="flex-1 gap-2">
              <Skeleton width="65%" height={16} />
              <Skeleton width="35%" height={12} />
            </View>
          </View>
          <View className="mt-4 gap-2">
            <Skeleton height={8} radius={4} />
            <Skeleton width="45%" height={12} />
          </View>
        </Card>
      ))}
    </View>
  );
}
