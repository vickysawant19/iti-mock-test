import { useGetCollegeQuery } from "@/store/api/collegeApi";
import { useGetTradeQuery } from "@/store/api/tradeApi";

/**
 * Shared RTK-cached college + trade lookup for view-batch tabs.
 */
export function useBatchSchoolInfo(batchData) {
  const collegeId = batchData?.collegeId?.$id || batchData?.collegeId;
  const tradeId = batchData?.tradeId?.$id || batchData?.tradeId;

  const { data: college, isLoading: collegeDataLoading } = useGetCollegeQuery(
    collegeId,
    { skip: !collegeId }
  );
  const { data: trade, isLoading: tradeDataLoading } = useGetTradeQuery(
    tradeId,
    { skip: !tradeId }
  );

  return {
    college,
    trade,
    collegeDataLoading,
    tradeDataLoading,
  };
}
