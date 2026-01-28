import React from 'react';
import { BarChart3, IndianRupee, TrendingUp, CreditCard, Target, Clock } from 'lucide-react';

// Daily Sales Summary API response interface based on actual response
interface DailySalesSummaryResponse {
  date: string;
  summary: {
    opening_balance_count: number;
    opening_balance_amount: number;
    received_count: number;
    received_amount: number;
    sales_amount: number;
    total_profit: number;
  };
  category_breakdown: {
    Liquor: {
      opening_stock_count: number;
      opening_stock_amount: number;
      received_count: number;
      received_amount: number;
      withdrawn_count: number;
      withdrawn_amount: number;
      closing_stock_count: number;
      closing_amount: number;
      sales_value_total: number;
      profit_total: number;
    };
    Beer: {
      opening_stock_count: number;
      opening_stock_amount: number;
      received_count: number;
      received_amount: number;
      withdrawn_count: number;
      withdrawn_amount: number;
      closing_stock_count: number;
      closing_amount: number;
      sales_value_total: number;
      profit_total: number;
    };
    "Country Liquor": {
      opening_stock_count: number;
      opening_stock_amount: number;
      received_count: number;
      received_amount: number;
      withdrawn_count: number;
      withdrawn_amount: number;
      closing_stock_count: number;
      closing_amount: number;
      sales_value_total: number;
      profit_total: number;
    };
  };
  grand_total: {
    opening_stock_count: number;
    opening_stock_amount: number;
    received_count: number;
    received_amount: number;
    withdrawn_count: number;
    withdrawn_amount: number;
    closing_stock_count: number;
    closing_amount: number;
    sales_value_total: number;
    profit_total: number;
  };
}

interface DailySalesSummaryProps {
  dailySalesSummary: DailySalesSummaryResponse | null;
  isLoadingSummary: boolean;
  selectedDate: Date;
  formatDate: (date: Date) => string;
}

export const DailySalesSummary: React.FC<DailySalesSummaryProps> = ({
  dailySalesSummary,
  isLoadingSummary,
  selectedDate,
  formatDate
}) => {
  // If no API data is available, show a message
  if (!dailySalesSummary && !isLoadingSummary) {
    return (
      <div className="bg-white rounded-xl shadow-lg overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 backdrop-blur-sm rounded-lg">
              <BarChart3 size={24} className="text-white" />
            </div>
            <div>
              <h3 className="text-xl font-bold">Daily Sales Summary</h3>
              <p className="text-white/80 text-sm">{formatDate(selectedDate)}</p>
            </div>
          </div>
        </div>
        <div className="p-8 text-center">
          <div className="text-gray-500 mb-4">
            <BarChart3 size={48} className="mx-auto text-gray-300 mb-4" />
            <h4 className="text-lg font-semibold text-gray-700 mb-2">No Summary Data Available</h4>
            <p className="text-sm text-gray-500">
              Daily sales summary data is not available for {formatDate(selectedDate)}.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-lg overflow-hidden">
      <div className="px-6 py-4 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-white/20 backdrop-blur-sm rounded-lg">
            <BarChart3 size={24} className="text-white" />
          </div>
          <div>
            <h3 className="text-xl font-bold">Daily Sales Summary</h3>
            <p className="text-white/80 text-sm">{formatDate(selectedDate)}</p>
            {isLoadingSummary && (
              <div className="flex items-center gap-2 mt-1">
                <Clock size={14} className="text-white/80 animate-spin" />
                <span className="text-xs text-white/80">Loading summary...</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="p-6">
        {/* Summary Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl p-4 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-white/20 backdrop-blur-sm rounded-lg">
                <IndianRupee className="text-white" size={20} />
              </div>
              <span className="text-xs text-white/80 font-medium">Opening Balance</span>
            </div>
            <p className="text-2xl font-bold mb-1">
              ₹{dailySalesSummary?.summary.opening_balance_amount.toLocaleString() || '0'}
            </p>
            <p className="text-white/80 text-xs">
              {dailySalesSummary?.summary.opening_balance_count || 0} items
            </p>
          </div>

          <div className="bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl p-4 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-white/20 backdrop-blur-sm rounded-lg">
                <TrendingUp className="text-white" size={20} />
              </div>
              <span className="text-xs text-white/80 font-medium">Received</span>
            </div>
            <p className="text-2xl font-bold mb-1">
              ₹{dailySalesSummary?.summary.received_amount.toLocaleString() || '0'}
            </p>
            <p className="text-white/80 text-xs">
              {dailySalesSummary?.summary.received_count || 0} items
            </p>
          </div>

          <div className="bg-gradient-to-br from-blue-500 to-cyan-600 rounded-xl p-4 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-white/20 backdrop-blur-sm rounded-lg">
                <CreditCard className="text-white" size={20} />
              </div>
              <span className="text-xs text-white/80 font-medium">Sales Amount</span>
            </div>
            <p className="text-2xl font-bold mb-1">
              ₹{dailySalesSummary?.summary.sales_amount.toLocaleString() || '0'}
            </p>
            <p className="text-white/80 text-xs">Total sales revenue</p>
          </div>

          <div className="bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl p-4 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-white/20 backdrop-blur-sm rounded-lg">
                <Target className="text-white" size={20} />
              </div>
              <span className="text-xs text-white/80 font-medium">Total Profit</span>
            </div>
            <p className="text-2xl font-bold mb-1">
              ₹{dailySalesSummary?.summary.total_profit.toLocaleString() || '0'}
            </p>
            <p className="text-white/80 text-xs">API calculated profit</p>
          </div>
        </div>

        {/* Category Breakdown Table */}
        <div className="overflow-x-auto rounded-xl shadow-lg border border-gray-100">
          <table className="w-full border-collapse bg-white">
            <thead>
              <tr className="bg-gradient-to-r from-slate-800 via-slate-700 to-slate-800 text-white">
                <th className="py-5 px-6 text-left font-bold text-sm uppercase tracking-wider border-r border-slate-600">Category</th>
                <th className="py-5 px-4 text-center font-bold text-sm uppercase tracking-wider border-r border-slate-600">Opening Stock</th>
                <th className="py-5 px-4 text-center font-bold text-sm uppercase tracking-wider border-r border-slate-600">Received</th>
                <th className="py-5 px-4 text-center font-bold text-sm uppercase tracking-wider border-r border-slate-600">Withdrawn</th>
                <th className="py-5 px-4 text-center font-bold text-sm uppercase tracking-wider border-r border-slate-600">Closing Stock</th>
                <th className="py-5 px-4 text-center font-bold text-sm uppercase tracking-wider border-r border-slate-600">Sales Value (₹)</th>
                <th className="py-5 px-4 text-center font-bold text-sm uppercase tracking-wider">Profit (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr className="hover:bg-purple-50/80 transition-all duration-200 border-b border-gray-100 group">
                <td className="py-5 px-6 font-bold text-purple-700 bg-gradient-to-r from-purple-50 to-purple-100/50 border-r border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
                    <span className="text-lg">Liquor</span>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-gray-900">
                      {dailySalesSummary?.category_breakdown.Liquor.opening_stock_count || 0}
                    </div>
                    <div className="text-xs text-gray-600 font-medium">
                      ₹{dailySalesSummary?.category_breakdown.Liquor.opening_stock_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-green-600">
                      {dailySalesSummary?.category_breakdown.Liquor.received_count || 0}
                    </div>
                    <div className="text-xs text-green-600 font-medium">
                      ₹{dailySalesSummary?.category_breakdown.Liquor.received_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-red-600">
                      {dailySalesSummary?.category_breakdown.Liquor.withdrawn_count || 0}
                    </div>
                    <div className="text-xs text-red-600 font-medium">
                      ₹{dailySalesSummary?.category_breakdown.Liquor.withdrawn_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-purple-600">
                      {dailySalesSummary?.category_breakdown.Liquor.closing_stock_count || 0}
                    </div>
                    <div className="text-xs text-purple-600 font-medium">
                      ₹{dailySalesSummary?.category_breakdown.Liquor.closing_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="text-lg font-bold text-blue-600">
                    ₹{dailySalesSummary?.category_breakdown.Liquor.sales_value_total.toLocaleString() || '0'}
                  </div>
                </td>
                <td className="py-5 px-4 text-center">
                  <div className="text-lg font-bold text-green-600">
                    ₹{dailySalesSummary?.category_breakdown.Liquor.profit_total.toLocaleString() || '0'}
                  </div>
                </td>
              </tr>
              <tr className="hover:bg-amber-50/80 transition-all duration-200 border-b border-gray-100 group bg-gray-50/30">
                <td className="py-5 px-6 font-bold text-amber-700 bg-gradient-to-r from-amber-50 to-amber-100/50 border-r border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 bg-amber-500 rounded-full"></div>
                    <span className="text-lg">Beer</span>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-gray-900">
                      {dailySalesSummary?.category_breakdown.Beer.opening_stock_count || 0}
                    </div>
                    <div className="text-xs text-gray-600 font-medium">
                      ₹{dailySalesSummary?.category_breakdown.Beer.opening_stock_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-green-600">
                      {dailySalesSummary?.category_breakdown.Beer.received_count || 0}
                    </div>
                    <div className="text-xs text-green-600 font-medium">
                      ₹{dailySalesSummary?.category_breakdown.Beer.received_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-red-600">
                      {dailySalesSummary?.category_breakdown.Beer.withdrawn_count || 0}
                    </div>
                    <div className="text-xs text-red-600 font-medium">
                      ₹{dailySalesSummary?.category_breakdown.Beer.withdrawn_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-purple-600">
                      {dailySalesSummary?.category_breakdown.Beer.closing_stock_count || 0}
                    </div>
                    <div className="text-xs text-purple-600 font-medium">
                      ₹{dailySalesSummary?.category_breakdown.Beer.closing_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="text-lg font-bold text-blue-600">
                    ₹{dailySalesSummary?.category_breakdown.Beer.sales_value_total.toLocaleString() || '0'}
                  </div>
                </td>
                <td className="py-5 px-4 text-center">
                  <div className="text-lg font-bold text-green-600">
                    ₹{dailySalesSummary?.category_breakdown.Beer.profit_total.toLocaleString() || '0'}
                  </div>
                </td>
              </tr>
              <tr className="hover:bg-emerald-50/80 transition-all duration-200 border-b border-gray-100 group">
                <td className="py-5 px-6 font-bold text-emerald-700 bg-gradient-to-r from-emerald-50 to-emerald-100/50 border-r border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 bg-emerald-500 rounded-full"></div>
                    <span className="text-lg">Country Liquor</span>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-gray-900">
                      {dailySalesSummary?.category_breakdown["Country Liquor"].opening_stock_count || 0}
                    </div>
                    <div className="text-xs text-gray-600 font-medium">
                      ₹{dailySalesSummary?.category_breakdown["Country Liquor"].opening_stock_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-green-600">
                      {dailySalesSummary?.category_breakdown["Country Liquor"].received_count || 0}
                    </div>
                    <div className="text-xs text-green-600 font-medium">
                      ₹{dailySalesSummary?.category_breakdown["Country Liquor"].received_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-red-600">
                      {dailySalesSummary?.category_breakdown["Country Liquor"].withdrawn_count || 0}
                    </div>
                    <div className="text-xs text-red-600 font-medium">
                      ₹{dailySalesSummary?.category_breakdown["Country Liquor"].withdrawn_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-purple-600">
                      {dailySalesSummary?.category_breakdown["Country Liquor"].closing_stock_count || 0}
                    </div>
                    <div className="text-xs text-purple-600 font-medium">
                      ₹{dailySalesSummary?.category_breakdown["Country Liquor"].closing_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-5 px-4 text-center border-r border-gray-100">
                  <div className="text-lg font-bold text-blue-600">
                    ₹{dailySalesSummary?.category_breakdown["Country Liquor"].sales_value_total.toLocaleString() || '0'}
                  </div>
                </td>
                <td className="py-5 px-4 text-center">
                  <div className="text-lg font-bold text-green-600">
                    ₹{dailySalesSummary?.category_breakdown["Country Liquor"].profit_total.toLocaleString() || '0'}
                  </div>
                </td>
              </tr>
              <tr className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 text-white font-bold border-t-2 border-indigo-600 shadow-lg">
                <td className="py-6 px-6 font-bold text-xl border-r border-indigo-500">
                  <div className="flex items-center gap-3">
                    <div className="w-4 h-4 bg-white rounded-full"></div>
                    <span>GRAND TOTAL</span>
                  </div>
                </td>
                <td className="py-6 px-4 text-center border-r border-indigo-500">
                  <div className="space-y-1">
                    <div className="text-lg font-bold">
                      {dailySalesSummary?.grand_total.opening_stock_count || 0}
                    </div>
                    <div className="text-sm text-indigo-200 font-medium">
                      ₹{dailySalesSummary?.grand_total.opening_stock_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-6 px-4 text-center border-r border-indigo-500">
                  <div className="space-y-1">
                    <div className="text-lg font-bold text-green-200">
                      {dailySalesSummary?.grand_total.received_count || 0}
                    </div>
                    <div className="text-sm text-green-200 font-medium">
                      ₹{dailySalesSummary?.grand_total.received_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-6 px-4 text-center border-r border-indigo-500">
                  <div className="space-y-1">
                    <div className="text-lg font-bold text-red-200">
                      {dailySalesSummary?.grand_total.withdrawn_count || 0}
                    </div>
                    <div className="text-sm text-red-200 font-medium">
                      ₹{dailySalesSummary?.grand_total.withdrawn_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-6 px-4 text-center border-r border-indigo-500">
                  <div className="space-y-1">
                    <div className="text-lg font-bold text-purple-200">
                      {dailySalesSummary?.grand_total.closing_stock_count || 0}
                    </div>
                    <div className="text-sm text-purple-200 font-medium">
                      ₹{dailySalesSummary?.grand_total.closing_amount.toLocaleString() || '0'}
                    </div>
                  </div>
                </td>
                <td className="py-6 px-4 text-center border-r border-indigo-500">
                  <div className="text-xl font-bold text-blue-200">
                    ₹{dailySalesSummary?.grand_total.sales_value_total.toLocaleString() || '0'}
                  </div>
                </td>
                <td className="py-6 px-4 text-center">
                  <div className="text-xl font-bold text-green-200">
                    ₹{dailySalesSummary?.grand_total.profit_total.toLocaleString() || '0'}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}; 