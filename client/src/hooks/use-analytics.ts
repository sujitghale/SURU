import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { getAuthHeaders } from "@/hooks/use-auth";

export function useAnalytics(orgId: string | undefined) {
  const { data: demandForecast, isLoading: isForecastLoading } = useQuery({
    queryKey: [api.analytics.demandForecast.path, orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const url = `${api.analytics.demandForecast.path}?orgId=${orgId}`;
      const headers = await getAuthHeaders();
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error("Failed to fetch forecast");
      return api.analytics.demandForecast.responses[200].parse(await res.json());
    },
  });

  return { demandForecast, isForecastLoading };
}
