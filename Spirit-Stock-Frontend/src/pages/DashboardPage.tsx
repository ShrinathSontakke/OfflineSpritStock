import { useState, useEffect } from "react";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart,
  BarChart,
  Bar,
  Line,
} from "recharts";
import {
  Calendar,
  TrendingUp,
  DollarSign,
  Package,
  BarChart3,
  PieChart,
  ArrowUpRight,
  ArrowDownRight,
  AlertCircle,
  IndianRupee,
} from "lucide-react";
import { Calendar as CalendarComponent } from "../components/Calendar";
import { 
  InventoryStats, 
  DashboardMetricsResponse, 
  CoreMetrics, 
  TimePeriodInfo, 
  RevenueChartResponse, 
  RevenueChartDataPoint,
  SalesTrendResponse,
  SalesTrendDataPoint,
  InventoryDistributionResponse,
  CategoryDistribution,
  TypeDistribution,
  StockInsights
} from "../types";
import { fetchDashboardMetrics, fetchRevenueChart, fetchSalesTrend, fetchInventoryDistribution } from "../utils/api";
import { 
  TrendingUpIcon,
} from "lucide-react";

// Custom hook for counting animation
const useCountUp = (endValue: number | null, duration: number = 1000) => {
  const [count, setCount] = useState(0);
  
  useEffect(() => {
    if (endValue === null) {
      setCount(0);
      return;
    }
    
    let startTime: number;
    let animationFrame: number;
    
    const animate = (currentTime: number) => {
      if (!startTime) startTime = currentTime;
      const progress = Math.min((currentTime - startTime) / duration, 1);
      
      setCount(Math.floor(endValue * progress));
      
      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      }
    };
    
    animationFrame = requestAnimationFrame(animate);
    
    return () => {
      if (animationFrame) {
        cancelAnimationFrame(animationFrame);
      }
    };
  }, [endValue, duration]);
  
  return count;
};

interface DashboardPageProps {
  stats: InventoryStats;
}



export function DashboardPage({}: DashboardPageProps) {
  const [chartFilter, setChartFilter] = useState<
    "weekly" | "monthly" | "yearly"
  >("weekly");

  // Dashboard metrics state
  const [dashboardMetrics, setDashboardMetrics] = useState<CoreMetrics | null>(null);
  const [timePeriodInfo, setTimePeriodInfo] = useState<TimePeriodInfo | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(false);

  // Revenue chart data state
  const [revenueChartData, setRevenueChartData] = useState<RevenueChartDataPoint[] | null>(null);
  const [revenueChartLoading, setRevenueChartLoading] = useState(false);

  // Sales trend data state
  const [salesTrendData, setSalesTrendData] = useState<SalesTrendDataPoint[] | null>(null);
  const [salesTrendLoading, setSalesTrendLoading] = useState(false);

  // Inventory distribution data state
  const [inventoryDistribution, setInventoryDistribution] = useState<InventoryDistributionResponse | null>(null);
  const [inventoryDistributionLoading, setInventoryDistributionLoading] = useState(false);

  // Counting animation hooks for metrics
  const totalItemsCount = useCountUp(dashboardMetrics?.total_items || null, 1500);
  const lowStockCount = useCountUp(dashboardMetrics?.low_stock_items || null, 1000);
  const totalValueCount = useCountUp(dashboardMetrics?.total_value || null, 2000);
  const totalProfitCount = useCountUp(dashboardMetrics?.total_profit || null, 2000);
  const revenueGrowthCount = useCountUp(dashboardMetrics?.revenue_growth || null, 1200);

  // Fetch dashboard metrics data
  useEffect(() => {
    const fetchDashboardMetricsData = async () => {
      setMetricsLoading(true);
      try {
        const response = await fetchDashboardMetrics(chartFilter);
        
        if (response.ok) {
          const data: DashboardMetricsResponse = await response.json();
          setDashboardMetrics(data.core_metrics);
          setTimePeriodInfo(data.time_period);
        } else {
          // Clear data if API fails - don't show fallback data
          setDashboardMetrics(null);
          setTimePeriodInfo(null);
        }
      } catch (error) {
        // Clear data on error - don't show fallback data
        setDashboardMetrics(null);
        setTimePeriodInfo(null);
      } finally {
        setMetricsLoading(false);
      }
    };

    fetchDashboardMetricsData();
  }, [chartFilter]);

  // Fetch revenue chart data
  useEffect(() => {
    const fetchRevenueChartData = async () => {
      setRevenueChartLoading(true);
      try {
        const response = await fetchRevenueChart(chartFilter);
        
        if (response.ok) {
          const data: RevenueChartResponse = await response.json();
          setRevenueChartData(data.data);
        } else {
          setRevenueChartData(null);
        }
      } catch (error) {
        setRevenueChartData(null);
      } finally {
        setRevenueChartLoading(false);
      }
    };

    fetchRevenueChartData();
  }, [chartFilter]);

  // Fetch sales trend data
  useEffect(() => {
    const fetchSalesTrendData = async () => {
      setSalesTrendLoading(true);
      try {
        const response = await fetchSalesTrend(chartFilter);
        
        if (response.ok) {
          const data: SalesTrendResponse = await response.json();
          setSalesTrendData(data.data);
        } else {
          setSalesTrendData(null);
        }
      } catch (error) {
        setSalesTrendData(null);
      } finally {
        setSalesTrendLoading(false);
      }
    };

    fetchSalesTrendData();
  }, [chartFilter]);

  // Fetch inventory distribution data
  useEffect(() => {
    const fetchInventoryDistributionData = async () => {
      setInventoryDistributionLoading(true);
      try {
        const response = await fetchInventoryDistribution();
        
        if (response.ok) {
          const data: InventoryDistributionResponse = await response.json();
          setInventoryDistribution(data);
        } else {
          setInventoryDistribution(null);
        }
      } catch (error) {
        setInventoryDistribution(null);
      } finally {
        setInventoryDistributionLoading(false);
      }
    };

    fetchInventoryDistributionData();
  }, []);

  // Initial fetch of monthly data when component mounts
  useEffect(() => {
    const fetchInitialData = async () => {
      setMetricsLoading(true);
      setRevenueChartLoading(true);
      setSalesTrendLoading(true);
      setInventoryDistributionLoading(true);
      try {
        const [metricsResponse, chartResponse, salesTrendResponse, inventoryDistributionResponse] = await Promise.all([
          fetchDashboardMetrics('weekly'),
          fetchRevenueChart('weekly'),
          fetchSalesTrend('weekly'),
          fetchInventoryDistribution()
        ]);
        
        if (metricsResponse.ok) {
          const data: DashboardMetricsResponse = await metricsResponse.json();
          setDashboardMetrics(data.core_metrics);
          setTimePeriodInfo(data.time_period);
        } else {
          setDashboardMetrics(null);
          setTimePeriodInfo(null);
        }

        if (chartResponse.ok) {
          const chartData: RevenueChartResponse = await chartResponse.json();
          setRevenueChartData(chartData.data);
        } else {
          setRevenueChartData(null);
        }

        if (salesTrendResponse.ok) {
          const salesTrendData: SalesTrendResponse = await salesTrendResponse.json();
          setSalesTrendData(salesTrendData.data);
        } else {
          setSalesTrendData(null);
        }

        if (inventoryDistributionResponse.ok) {
          const inventoryDistributionData: InventoryDistributionResponse = await inventoryDistributionResponse.json();
          setInventoryDistribution(inventoryDistributionData);
        } else {
          setInventoryDistribution(null);
        }
      } catch (error) {
        setDashboardMetrics(null);
        setTimePeriodInfo(null);
        setRevenueChartData(null);
        setSalesTrendData(null);
        setInventoryDistribution(null);
      } finally {
        setMetricsLoading(false);
        setRevenueChartLoading(false);
        setSalesTrendLoading(false);
        setInventoryDistributionLoading(false);
      }
    };

    fetchInitialData();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/50">
      <div className="px-4 lg:px-6">
        {/* Compact Dashboard Header */}
        <div className="mb-4">
          {/* Compact Heading */}
          <div className="flex items-center gap-3 mb-3">
                           <div className="relative">
                <div className="w-10 h-10 bg-gradient-to-br from-purple-600 via-pink-500 to-indigo-600 rounded-xl shadow-lg flex items-center justify-center">
                  <TrendingUp className="text-white" size={18} />
            </div>
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-gradient-to-br from-emerald-400 to-green-500 rounded-full border-2 border-white shadow-md flex items-center justify-center">
                <div className="w-1 h-1 bg-white rounded-full animate-pulse"></div>
              </div>
            </div>
             <div className="flex-1">
              <h1 className="text-xl lg:text-2xl font-bold bg-gradient-to-r from-gray-900 via-purple-800 to-indigo-600 bg-clip-text text-transparent mb-1">
                Dashboard
              </h1>
              <p className="text-sm text-gray-600 font-medium">
                Welcome back! Here's your inventory overview.
              </p>
          </div>
            </div>

          {/* Enhanced Compact Quick Actions Section */}
          <div className="mb-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
              {/* Total Items */}
              <div className="group relative overflow-hidden bg-gradient-to-br from-white/95 via-blue-50/40 to-indigo-50/30 backdrop-blur-sm rounded-2xl shadow-xl border border-white/40 hover:shadow-2xl transition-all duration-700 hover:-translate-y-2">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-transparent to-indigo-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                <div className="absolute top-0 left-0 w-32 h-32 bg-gradient-to-br from-blue-200/20 to-transparent rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                <div className="relative p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg transform group-hover:scale-110 transition-transform duration-500">
                      <Package className="text-white" size={18} />
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-100/80 backdrop-blur-sm rounded-full border border-blue-200/50">
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                      <span className="text-xs font-semibold text-blue-700">
                        Live
                      </span>
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-800 mb-2">
                      Total Items
                    </h3>
                    <p className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-2">
                      {metricsLoading ? totalItemsCount.toLocaleString() : (dashboardMetrics ? dashboardMetrics.total_items.toLocaleString() : 'No Data')}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-gray-600">
                    </div>
                  </div>
                </div>
              </div>

               {/* Low Stock */}
              <div className="group relative overflow-hidden bg-gradient-to-br from-white/95 via-orange-50/40 to-red-50/30 backdrop-blur-sm rounded-2xl shadow-xl border border-white/40 hover:shadow-2xl transition-all duration-700 hover:-translate-y-2">
                 <div className="absolute inset-0 bg-gradient-to-br from-orange-500/10 via-transparent to-red-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                 <div className="absolute top-0 left-0 w-32 h-32 bg-gradient-to-br from-orange-200/20 to-transparent rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                <div className="relative p-5">
                   <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-gradient-to-br from-orange-500 to-red-600 rounded-xl shadow-lg transform group-hover:scale-110 transition-transform duration-500">
                      <AlertCircle className="text-white" size={18} />
                     </div>
                     <div className="flex items-center gap-2 px-3 py-1.5 bg-orange-100/80 backdrop-blur-sm rounded-full border border-orange-200/50">
                       <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse"></div>
                      <span className="text-xs font-semibold text-orange-700">
                        Alert
                      </span>
                     </div>
                   </div>
                   <div>
                    <h3 className="text-sm font-bold text-gray-800 mb-2">
                      Low Stock
                    </h3>
                    <p className="text-3xl font-bold bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent mb-2">
                      {metricsLoading ? lowStockCount : (dashboardMetrics ? dashboardMetrics.low_stock_items : 'No Data')}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-gray-600">
                      <ArrowDownRight className="text-red-500" size={14} />
                       <span className="text-red-600 font-semibold">Requires attention</span>
                     </div>
                   </div>
                 </div>
               </div>

               {/* Total Value */}
              <div className="group relative overflow-hidden bg-gradient-to-br from-white/95 via-emerald-50/40 to-green-50/30 backdrop-blur-sm rounded-2xl shadow-xl border border-white/40 hover:shadow-2xl transition-all duration-700 hover:-translate-y-2">
                 <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 via-transparent to-green-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                 <div className="absolute top-0 left-0 w-32 h-32 bg-gradient-to-br from-emerald-200/20 to-transparent rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                <div className="relative p-5">
                   <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-gradient-to-br from-emerald-500 to-green-600 rounded-xl shadow-lg transform group-hover:scale-110 transition-transform duration-500">
                      <IndianRupee className="text-white" size={18} />
                     </div>
                     <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-100/80 backdrop-blur-sm rounded-full border border-emerald-200/50">
                       <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                      <span className="text-xs font-semibold text-emerald-700">
                        Live
                      </span>
                     </div>
                   </div>
                   <div>
                    <h3 className="text-sm font-bold text-gray-800 mb-2">
                      Total Value
                    </h3>
                    <p className="text-3xl font-bold bg-gradient-to-r from-emerald-600 to-green-600 bg-clip-text text-transparent mb-2">
                      ₹{metricsLoading ? totalValueCount.toLocaleString() : (dashboardMetrics ? dashboardMetrics.total_value.toLocaleString() : 'No Data')}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-gray-600">                      
                     </div>
                   </div>
                 </div>
               </div>

               {/* Profit */}
              <div className="group relative overflow-hidden bg-gradient-to-br from-white/95 via-amber-50/40 to-yellow-50/30 backdrop-blur-sm rounded-2xl shadow-xl border border-white/40 hover:shadow-2xl transition-all duration-700 hover:-translate-y-2">
                 <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 via-transparent to-yellow-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                 <div className="absolute top-0 left-0 w-32 h-32 bg-gradient-to-br from-amber-200/20 to-transparent rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                <div className="relative p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-gradient-to-br from-amber-500 to-yellow-600 rounded-xl shadow-lg transform group-hover:scale-110 transition-transform duration-500">
                      <TrendingUp className="text-white" size={18} />
                     </div>
                     <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-100/80 backdrop-blur-sm rounded-full border border-amber-200/50">
                      <div className="w-2 h-2 bg-amber-500 rounded-full animate-pulse"></div>
                      <span className="text-xs font-semibold text-amber-700">
                        Live
                      </span>
                     </div>
                   </div>
                   <div>
                    <h3 className="text-sm font-bold text-gray-800 mb-2">
                      Profit
                    </h3>
                    <p className="text-3xl font-bold bg-gradient-to-r from-amber-600 to-yellow-600 bg-clip-text text-transparent mb-2">
                      ₹{metricsLoading ? totalProfitCount.toLocaleString() : (dashboardMetrics ? dashboardMetrics.total_profit.toLocaleString() : 'No Data')}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-gray-600">
                      
                     </div>
                   </div>
                 </div>
               </div>

               {/* Revenue Growth */}
              <div className="group relative overflow-hidden bg-gradient-to-br from-white/95 via-purple-50/40 to-pink-50/30 backdrop-blur-sm rounded-2xl shadow-xl border border-white/40 hover:shadow-2xl transition-all duration-700 hover:-translate-y-2">
                 <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 via-transparent to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                 <div className="absolute top-0 left-0 w-32 h-32 bg-gradient-to-br from-purple-200/20 to-transparent rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                <div className="relative p-5">
                   <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl shadow-lg transform group-hover:scale-110 transition-transform duration-500">
                      <TrendingUp className="text-white" size={18} />
                     </div>
                     <div className="flex items-center gap-2 px-3 py-1.5 bg-purple-100/80 backdrop-blur-sm rounded-full border border-purple-200/50">
                       <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse"></div>
                      <span className="text-xs font-semibold text-purple-700">
                        Live
                      </span>
                     </div>
                   </div>
                   <div>
                    <h3 className="text-sm font-bold text-gray-800 mb-2">
                      Revenue Growth
                    </h3>
                    <p className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent mb-2">
                      {metricsLoading ? `${revenueGrowthCount.toFixed(1)}%` : (dashboardMetrics ? `${dashboardMetrics.revenue_growth.toFixed(1)}%` : 'No Data')}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-gray-600">
                      <ArrowUpRight className="text-green-500" size={14} />
                      <span className="text-green-600 font-semibold">
                        {metricsLoading ? 'Loading...' : (dashboardMetrics ? `+${dashboardMetrics.revenue_growth.toFixed(1)}%` : 'No Data')}
                      </span>
                       <span className="text-gray-500">from last period</span>
                     </div>
                   </div>
                 </div>
               </div>
             </div>
           </div>

                     {/* Compact Analytics and Calendar Row */}
           <div className="flex items-start justify-between mt-6">
            {/* Compact Revenue Analytics Chart - Left Side */}
            <div className="flex-1 mr-6">
              <div className="bg-white/90 backdrop-blur-sm rounded-2xl shadow-lg border border-white/20 p-6">
                <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
                   <div className="p-2 bg-gradient-to-br from-emerald-500 to-green-600 rounded-lg">
                      <TrendingUpIcon className="text-white" size={18} />
              </div>
                   <div>
                      <h3 className="text-lg font-bold text-gray-900">
                        Revenue Analytics
                      </h3>
                      <p className="text-xs text-gray-600">
                        Revenue performance over time
                      </p>
            </div>
          </div>

                  {/* Filter Buttons */}
                  <div className="flex items-center gap-2 mb-4">
                    <button
                      onClick={() => setChartFilter("weekly")}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200 ${
                        chartFilter === "weekly"
                          ? "bg-emerald-500 text-white shadow-md"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      Weekly
                    </button>
                    <button
                      onClick={() => setChartFilter("monthly")}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200 ${
                        chartFilter === "monthly"
                          ? "bg-emerald-500 text-white shadow-md"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      onClick={() => setChartFilter("yearly")}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200 ${
                        chartFilter === "yearly"
                          ? "bg-emerald-500 text-white shadow-md"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      Yearly
                    </button>
          </div>
        </div>

                {/* Modern Line Chart */}
                <div className="h-72 bg-gradient-to-br from-emerald-50 to-green-50 rounded-xl p-4">
                  {revenueChartLoading ? (
                    <div className="h-full flex items-center justify-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
                    </div>
                  ) : revenueChartData && revenueChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={revenueChartData}
                        margin={{ top: 10, right: 10, left: 10, bottom: 10 }}
                      >
                        <defs>
                          <linearGradient
                            id="revenueGradient"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor="#10b981"
                              stopOpacity={0.3}
                            />
                            <stop
                              offset="95%"
                              stopColor="#10b981"
                              stopOpacity={0.1}
                            />
                          </linearGradient>
                          <linearGradient
                            id="ordersGradient"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor="#3b82f6"
                              stopOpacity={0.3}
                            />
                            <stop
                              offset="95%"
                              stopColor="#3b82f6"
                              stopOpacity={0.1}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#e5e7eb"
                          opacity={0.6}
                        />
                        <XAxis
                          dataKey="label"
                          stroke="#374151"
                          fontSize={12}
                          fontWeight={600}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke="#374151"
                          fontSize={11}
                          fontWeight={600}
                          tickFormatter={(value) => `₹${value / 1000}k`}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#1f2937",
                            border: "none",
                            borderRadius: "12px",
                            color: "#ffffff",
                            fontSize: "12px",
                            boxShadow:
                              "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
                            padding: "10px 14px",
                          }}
                          formatter={(value, name) => [
                            name === "revenue" ? `₹${Number(value).toLocaleString()}` : Number(value).toLocaleString(),
                            name === "revenue" ? "Revenue" : "Sales",
                          ]}
                          labelStyle={{ color: "#9ca3af", fontWeight: "600" }}
                          cursor={{ fill: "rgba(16, 185, 129, 0.1)" }}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#10b981"
                          strokeWidth={3}
                          fill="url(#revenueGradient)"
                          dot={{ fill: "#10b981", strokeWidth: 2, r: 4 }}
                          activeDot={{ r: 6, stroke: "#10b981", strokeWidth: 2 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="sales"
                          stroke="#3b82f6"
                          strokeWidth={2}
                          dot={{ fill: "#3b82f6", strokeWidth: 2, r: 3 }}
                          activeDot={{ r: 5, stroke: "#3b82f6", strokeWidth: 2 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center">
                      <div className="text-center">
                        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                          <TrendingUpIcon className="text-gray-400" size={24} />
                        </div>
                        <h4 className="text-gray-500 font-medium mb-2">No Revenue Data Available</h4>
                        <p className="text-sm text-gray-400">
                          Unable to fetch revenue chart data for the {chartFilter} period
                        </p>
                      </div>
                    </div>
                  )}
                </div>
            </div>
          </div>

            {/* Compact Calendar - Right Side */}
            <div className="w-70">
                 <CalendarComponent />
            </div>
          </div>
        </div>

                  {/* Main Content Section */}
         <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
           {/* Column Stacked Chart */}
          <div className="relative overflow-hidden bg-gradient-to-br from-white/95 via-orange-50/30 to-amber-50/20 backdrop-blur-sm rounded-3xl shadow-2xl border border-white/30">
            <div className="absolute inset-0 bg-gradient-to-br from-orange-500/5 via-transparent to-amber-500/5 opacity-0 transition-opacity duration-700"></div>
             <div className="relative p-8">
               <div className="flex items-center justify-between mb-8">
                 <div className="flex items-center gap-4">
                   <div className="relative">
                     <div className="p-3 bg-gradient-to-br from-orange-600 via-red-500 to-amber-600 rounded-2xl shadow-xl transform group-hover:scale-110 transition-transform duration-500">
                       <BarChart3 className="text-white" size={18} />
                     </div>
                   </div>
                   <div>
                    <h3 className="text-lg font-bold text-gray-900">Sales Trend</h3>
                    <p className="text-xs text-gray-600">Sales performance by liquor category</p>
                   </div>
                 </div>
                <div className="flex items-center gap-4">
                  {/* Simple Filter Buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setChartFilter('weekly')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200 ${
                        chartFilter === 'weekly'
                          ? 'bg-orange-500 text-white shadow-md'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Weekly
                    </button>
                    <button
                      onClick={() => setChartFilter('monthly')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200 ${
                        chartFilter === 'monthly'
                          ? 'bg-orange-500 text-white shadow-md'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      onClick={() => setChartFilter('yearly')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200 ${
                        chartFilter === 'yearly'
                          ? 'bg-orange-500 text-white shadow-md'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Yearly
                    </button>
                  </div>
                 </div>
               </div>
             
               {/* Modern Liquor Inventory Chart */}
              <div className="relative h-96 mb-4 bg-gradient-to-br from-gray-50/80 via-white to-orange-50/20 backdrop-blur-sm rounded-2xl p-6 shadow-lg border border-gray-100 overflow-hidden">
                {/* Subtle orange glow in top corners */}
                <div className="absolute top-0 left-0 w-24 h-24 bg-gradient-to-br from-orange-200/20 to-transparent rounded-full blur-2xl"></div>
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-orange-200/20 to-transparent rounded-full blur-2xl"></div>
                
                <div className="relative h-full">
                  {salesTrendLoading ? (
                    <div className="h-full flex items-center justify-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
                    </div>
                  ) : salesTrendData && salesTrendData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={salesTrendData}
                        margin={{ top: 20, right: 30, left: 20, bottom: 20 }}
                      >
                        <defs>
                          <linearGradient id="brandyGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#a855f7" stopOpacity={1}/>
                            <stop offset="100%" stopColor="#8b5cf6" stopOpacity={1}/>
                          </linearGradient>
                          <linearGradient id="countryLiquorGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#60a5fa" stopOpacity={1}/>
                            <stop offset="100%" stopColor="#3b82f6" stopOpacity={1}/>
                          </linearGradient>
                          <linearGradient id="craftBeerGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#fbbf24" stopOpacity={1}/>
                            <stop offset="100%" stopColor="#f59e0b" stopOpacity={1}/>
                          </linearGradient>
                          <linearGradient id="ginGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#34d399" stopOpacity={1}/>
                            <stop offset="100%" stopColor="#10b981" stopOpacity={1}/>
                          </linearGradient>
                          <linearGradient id="imflGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#f97316" stopOpacity={1}/>
                            <stop offset="100%" stopColor="#ea580c" stopOpacity={1}/>
                          </linearGradient>
                          <linearGradient id="indianWhiskyGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#ec4899" stopOpacity={1}/>
                            <stop offset="100%" stopColor="#db2777" stopOpacity={1}/>
                          </linearGradient>
                          <linearGradient id="rumGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#8b5cf6" stopOpacity={1}/>
                            <stop offset="100%" stopColor="#7c3aed" stopOpacity={1}/>
                          </linearGradient>
                          <linearGradient id="scotchWhiskyGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#06b6d4" stopOpacity={1}/>
                            <stop offset="100%" stopColor="#0891b2" stopOpacity={1}/>
                          </linearGradient>
                          <linearGradient id="vodkaGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#84cc16" stopOpacity={1}/>
                            <stop offset="100%" stopColor="#65a30d" stopOpacity={1}/>
                          </linearGradient>
                          <linearGradient id="whiskeyGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#ef4444" stopOpacity={1}/>
                            <stop offset="100%" stopColor="#dc2626" stopOpacity={1}/>
                          </linearGradient>
                        </defs>
                        
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#e5e7eb"
                          opacity={0.4}
                          strokeWidth={0.5}
                        />
                        <XAxis
                          dataKey="label"
                          stroke="#6b7280"
                          fontSize={11}
                          fontWeight={500}
                          tickLine={false}
                          axisLine={false}
                          tick={{ fill: '#6b7280', fontSize: 10 }}
                        />
                        <YAxis
                          stroke="#6b7280"
                          fontSize={10}
                          fontWeight={500}
                          tickFormatter={(value) => `${value}`}
                          tickLine={false}
                          axisLine={false}
                          tick={{ fill: '#6b7280', fontSize: 9 }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#ffffff',
                            border: '1px solid #e5e7eb',
                            borderRadius: '8px',
                            color: '#374151',
                            fontSize: '11px',
                            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
                            padding: '6px 10px'
                          }}
                          formatter={(value, name) => [`${value}`, name]}
                          labelStyle={{ color: '#6b7280', fontWeight: '500' }}
                          cursor={{ fill: 'rgba(59, 130, 246, 0.1)' }}
                        />
                        <Legend
                          wrapperStyle={{
                            paddingTop: '10px',
                            fontSize: '10px',
                            fontWeight: '500',
                            color: '#374151'
                          }}
                          iconType="circle"
                          iconSize={5}
                        />
                        
                        <Bar
                          dataKey="Brandy"
                          stackId="a"
                          fill="url(#brandyGradient)"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Country Liquor"
                          stackId="a"
                          fill="url(#countryLiquorGradient)"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Craft Beer"
                          stackId="a"
                          fill="url(#craftBeerGradient)"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Gin"
                          stackId="a"
                          fill="url(#ginGradient)"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Indian Made Foreign Liquor (IMFL)"
                          stackId="a"
                          fill="url(#imflGradient)"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Indian Whisky"
                          stackId="a"
                          fill="url(#indianWhiskyGradient)"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Rum"
                          stackId="a"
                          fill="url(#rumGradient)"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Scotch Whisky"
                          stackId="a"
                          fill="url(#scotchWhiskyGradient)"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Vodka"
                          stackId="a"
                          fill="url(#vodkaGradient)"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Whiskey"
                          stackId="a"
                          fill="url(#whiskeyGradient)"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center">
                      <div className="text-center">
                        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                          <BarChart3 className="text-gray-400" size={24} />
                        </div>
                        <h4 className="text-gray-500 font-medium mb-2">No Sales Trend Data Available</h4>
                        <p className="text-sm text-gray-400">
                          Unable to fetch sales trend data for the {chartFilter} period
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Compact Inventory Distribution */}
          <div className="group relative overflow-hidden bg-gradient-to-br from-white/95 via-purple-50/30 to-indigo-50/20 backdrop-blur-sm rounded-2xl shadow-lg border border-white/30 transition-all duration-500">
            <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 via-transparent to-indigo-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            <div className="relative p-6">
                       <div className="flex items-center justify-between mb-4">
                         <div className="flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-br from-purple-600 via-pink-500 to-indigo-600 rounded-lg shadow-md">
                    <PieChart className="text-white" size={18} />
                  </div>
                     <div>
                    <h3 className="text-lg font-bold text-gray-900">Inventory Distribution</h3>
                    <p className="text-xs text-gray-600">Stock levels by product category</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 px-2 py-1 bg-purple-100 rounded-full">
                  <div className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-pulse"></div>
                  <span className="text-xs font-medium text-purple-700">Live</span>
                </div>
              </div>

              {/* Compact Product Categories */}
              <div className="grid grid-cols-3 gap-4 mb-4">
                {inventoryDistributionLoading ? (
                  // Loading skeleton for categories
                  Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="relative overflow-hidden bg-gradient-to-br from-white/90 to-white/70 backdrop-blur-sm rounded-xl p-4 border border-white/40 shadow-sm">
                      <div className="animate-pulse">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 bg-gray-300 rounded-full"></div>
                            <div className="w-6 h-6 bg-gray-300 rounded"></div>
                          </div>
                          <div className="w-12 h-5 bg-gray-300 rounded-full"></div>
                        </div>
                        <div className="space-y-2">
                          <div className="w-20 h-4 bg-gray-300 rounded"></div>
                          <div className="w-16 h-6 bg-gray-300 rounded"></div>
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <div className="w-16 h-3 bg-gray-300 rounded"></div>
                              <div className="w-12 h-3 bg-gray-300 rounded"></div>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-1.5">
                              <div className="bg-gray-300 h-1.5 rounded-full w-3/4"></div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                ) : inventoryDistribution?.category_distribution ? (
                  // Real API data for categories
                  Object.entries(inventoryDistribution.category_distribution).map(([categoryName, categoryData], index) => {
                    const colors = [
                      { color: 'text-purple-600', bgColor: 'bg-purple-500', gradient: 'from-purple-500 to-purple-600', icon: '🍷' },
                      { color: 'text-amber-600', bgColor: 'bg-amber-500', gradient: 'from-amber-500 to-orange-600', icon: '🍺' },
                      { color: 'text-emerald-600', bgColor: 'bg-emerald-500', gradient: 'from-emerald-500 to-green-600', icon: '🥃' }
                    ];
                    const colorScheme = colors[index] || colors[0];
                    
                    return (
                      <div key={categoryName} className="group/category relative overflow-hidden bg-gradient-to-br from-white/90 to-white/70 backdrop-blur-sm rounded-xl p-4 border border-white/40 shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-1">
                        <div className={`absolute inset-0 bg-gradient-to-br ${colorScheme.gradient} opacity-0 group-hover/category:opacity-5 transition-opacity duration-300`}></div>
                        <div className="relative">
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <div className={`w-3 h-3 rounded-full ${colorScheme.bgColor} shadow-sm`}></div>
                              <div className="text-lg">{colorScheme.icon}</div>
                            </div>
                            <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold ${
                              index === 0 ? 'bg-purple-100 text-purple-700' :
                              index === 1 ? 'bg-amber-100 text-amber-700' :
                              'bg-emerald-100 text-emerald-700'
                            }`}>
                              <span>{categoryData.percentage.toFixed(1)}%</span>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div>
                              <div className={`text-xs font-semibold ${colorScheme.color} mb-1`}>{categoryName}</div>
                              <div className="text-xl font-bold text-gray-900">{categoryData.count}</div>
                            </div>
                            
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-xs text-gray-500">
                                <span>Stock Level</span>
                                <span>{categoryData.stock.toLocaleString()}</span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-1.5 shadow-inner">
                                <div 
                                  className={`bg-gradient-to-r ${colorScheme.gradient} h-1.5 rounded-full transition-all duration-500 shadow-sm`}
                                  style={{ width: `${categoryData.percentage}%` }}
                                ></div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  // Fallback when no data
                  <div className="col-span-3 text-center py-8">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <PieChart className="text-gray-400" size={24} />
                    </div>
                    <h4 className="text-gray-500 font-medium mb-2">No Inventory Data Available</h4>
                    <p className="text-sm text-gray-400">
                      Unable to fetch inventory distribution data
                    </p>
                  </div>
                )}
              </div>
               
              {/* Compact Horizontal Segmented Bar Chart */}
              <div className="mb-4">
                <div className="relative">
                  {inventoryDistributionLoading ? (
                    // Loading skeleton for segmented bar
                    <div className="animate-pulse">
                      <div className="flex h-6 bg-gray-200 rounded-xl overflow-hidden shadow-inner">
                        <div className="bg-gray-300 h-full" style={{ width: '45%' }}></div>
                        <div className="bg-gray-300 h-full" style={{ width: '32%' }}></div>
                        <div className="bg-gray-300 h-full" style={{ width: '23%' }}></div>
                      </div>
                      <div className="flex justify-between mt-2">
                        <div className="text-center">
                          <div className="w-16 h-3 bg-gray-300 rounded mb-1"></div>
                          <div className="w-8 h-3 bg-gray-300 rounded"></div>
                        </div>
                        <div className="text-center">
                          <div className="w-12 h-3 bg-gray-300 rounded mb-1"></div>
                          <div className="w-8 h-3 bg-gray-300 rounded"></div>
                        </div>
                        <div className="text-center">
                          <div className="w-20 h-3 bg-gray-300 rounded mb-1"></div>
                          <div className="w-8 h-3 bg-gray-300 rounded"></div>
                        </div>
                      </div>
                    </div>
                  ) : inventoryDistribution?.category_distribution ? (
                    // Real API data for segmented bar
                    <>
                      <div className="flex h-6 bg-gray-200 rounded-xl overflow-hidden shadow-inner">
                        {Object.entries(inventoryDistribution.category_distribution).map(([categoryName, categoryData], index) => {
                          const colors = [
                            'from-purple-500 to-purple-600',
                            'from-amber-500 to-orange-600',
                            'from-emerald-500 to-green-600'
                          ];
                          const colorScheme = colors[index] || colors[0];
                          
                          return (
                            <div 
                              key={categoryName}
                              className={`bg-gradient-to-r ${colorScheme} relative group/segment hover:scale-105 transition-transform duration-300`} 
                              style={{ width: `${categoryData.percentage}%` }}
                            >
                              <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent opacity-0 group-hover/segment:opacity-100 transition-opacity duration-300"></div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Compact Segment Labels */}
                      <div className="flex justify-between mt-2">
                        {Object.entries(inventoryDistribution.category_distribution).map(([categoryName, categoryData], index) => {
                          const colors = [
                            'text-purple-600',
                            'text-amber-600',
                            'text-emerald-600'
                          ];
                          const colorScheme = colors[index] || colors[0];
                          
                          return (
                            <div key={categoryName} className="text-center">
                              <div className={`text-xs font-semibold ${colorScheme}`}>
                                {categoryName.length > 8 ? categoryName.substring(0, 8) + '...' : categoryName}
                              </div>
                              <div className="text-xs text-gray-500">{categoryData.percentage.toFixed(1)}%</div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    // Fallback when no data
                    <div className="text-center py-4">
                      <div className="text-sm text-gray-500">No distribution data available</div>
                    </div>
                  )}
                </div>
              </div>

              {/* Inventory Insights */}
              <div className="mt-4 pt-4 border-t border-gray-200/50">
                <div className="grid grid-cols-2 gap-4">
                  {/* Key Metrics */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between p-2 bg-gradient-to-r from-purple-50/60 to-indigo-50/60 rounded-lg border border-purple-100/50">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                        <span className="text-xs text-gray-600">Total Items</span>
                      </div>
                      <span className="text-xs font-semibold text-gray-800">
                        {inventoryDistributionLoading ? '...' : inventoryDistribution?.inventory_summary.total_items || 'N/A'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-2 bg-gradient-to-r from-emerald-50/60 to-green-50/60 rounded-lg border border-emerald-100/50">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                        <span className="text-xs text-gray-600">Low Stock</span>
                      </div>
                      <span className="text-xs font-semibold text-emerald-600">
                        {inventoryDistributionLoading ? '...' : inventoryDistribution?.inventory_summary.low_stock_items || 'N/A'}
                      </span>
                    </div>
                  </div>

                  {/* Quick Stats */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between p-2 bg-gradient-to-r from-amber-50/60 to-orange-50/60 rounded-lg border border-amber-100/50">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-amber-500 rounded-full"></div>
                        <span className="text-xs text-gray-600">Out of Stock</span>
                      </div>
                      <span className="text-xs font-semibold text-amber-600">
                        {inventoryDistributionLoading ? '...' : inventoryDistribution?.inventory_summary.out_of_stock_items || 'N/A'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-2 bg-gradient-to-r from-blue-50/60 to-indigo-50/60 rounded-lg border border-blue-100/50">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                        <span className="text-xs text-gray-600">Total Value</span>
                      </div>
                      <span className="text-xs font-semibold text-blue-600">
                        {inventoryDistributionLoading ? '...' : 
                          inventoryDistribution?.inventory_summary.total_value ? 
                          `₹${(inventoryDistribution.inventory_summary.total_value / 100000).toFixed(1)}L` : 'N/A'
                        }
                      </span>
                    </div>
                  </div>
                </div>

                {/* Stock Alerts */}
                {inventoryDistribution?.stock_insights.stock_alerts && inventoryDistribution.stock_insights.stock_alerts.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-gray-200/50">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                      <span className="text-xs font-semibold text-red-600">Stock Alerts</span>
                    </div>
                    <div className="space-y-2">
                      {inventoryDistribution.stock_insights.stock_alerts.slice(0, 3).map((alert, index) => (
                        <div key={index} className="flex items-center justify-between p-2 bg-gradient-to-r from-red-50/60 to-pink-50/60 rounded-lg border border-red-100/50">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-600">{alert.code}</span>
                            <span className="text-xs text-gray-500">({alert.size})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-red-600 font-semibold">
                              {alert.current_stock}/{alert.threshold}
                            </span>
                            <span className="text-xs text-gray-500">{alert.category}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
