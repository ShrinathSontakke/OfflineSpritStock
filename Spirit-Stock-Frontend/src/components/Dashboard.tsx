import React, { memo, useMemo } from 'react';
import { BarChart3, Package, AlertCircle, DollarSign, TrendingUp, TrendingDown, Activity, PieChart, LineChart, Target } from 'lucide-react';

interface InventoryStats {
  totalItems: number;
  lowStock: number;
  totalValue: number;
  categories: Record<string, number>;
}

interface DashboardProps {
  stats: InventoryStats;
}

const DashboardComponent: React.FC<DashboardProps> = ({ stats }) => {
  // Memoize expensive calculations
  const formattedValue = useMemo(() => {
    return stats.totalValue.toLocaleString();
  }, [stats.totalValue]);

  const categoryCount = useMemo(() => {
    return Object.keys(stats.categories).length;
  }, [stats.categories]);

  // Calculate percentage changes for animations (mock data for demo)
  const mockChanges = useMemo(() => ({
    totalItems: 12,
    lowStock: -3,
    totalValue: 8.5,
    categories: 2
  }), []);

  return (
    <div className="space-y-8">
      {/* Analytics Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Distribution Chart */}
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-100">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
              <PieChart className="text-white" size={20} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">Category Distribution</h3>
              <p className="text-sm text-gray-600">Product categories overview</p>
            </div>
          </div>
          
          <div className="space-y-3">
            {Object.entries(stats.categories).slice(0, 5).map(([category, count], index) => {
              const percentage = (count / stats.totalItems) * 100;
              const colors = [
                'from-blue-500 to-indigo-600',
                'from-emerald-500 to-green-600',
                'from-purple-500 to-indigo-600',
                'from-orange-500 to-red-500',
                'from-pink-500 to-rose-500'
              ];
              
              return (
                <div key={category} className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-gray-700">{category}</span>
                      <span className="text-sm font-bold text-gray-900">{count}</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className={`bg-gradient-to-r ${colors[index]} h-2 rounded-full transition-all duration-500`}
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Performance Metrics */}
        <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-2xl p-6 border border-emerald-100">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-gradient-to-br from-emerald-500 to-green-600 rounded-lg">
              <Target className="text-white" size={20} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">Performance Metrics</h3>
              <p className="text-sm text-gray-600">Key performance indicators</p>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="text-center p-4 bg-white/60 rounded-xl">
              <div className="text-2xl font-bold text-emerald-600 mb-1">
                {Math.round((stats.totalItems - stats.lowStock) / stats.totalItems * 100)}%
              </div>
              <div className="text-sm text-gray-600">Stock Health</div>
            </div>
            
            <div className="text-center p-4 bg-white/60 rounded-xl">
              <div className="text-2xl font-bold text-blue-600 mb-1">
                {categoryCount}
              </div>
              <div className="text-sm text-gray-600">Categories</div>
            </div>
            
            <div className="text-center p-4 bg-white/60 rounded-xl">
              <div className="text-2xl font-bold text-purple-600 mb-1">
                ₹{(stats.totalValue / stats.totalItems).toFixed(0)}
              </div>
              <div className="text-sm text-gray-600">Avg Value</div>
            </div>
            
            <div className="text-center p-4 bg-white/60 rounded-xl">
              <div className="text-2xl font-bold text-orange-600 mb-1">
                {stats.lowStock}
              </div>
              <div className="text-sm text-gray-600">Low Stock</div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button className="flex items-center justify-center gap-3 p-4 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl hover:from-blue-600 hover:to-indigo-700 transition-all duration-300 hover:shadow-lg group">
          <Activity className="group-hover:scale-110 transition-transform duration-300" size={20} />
          <span className="font-medium">View Analytics</span>
        </button>
        <button className="flex items-center justify-center gap-3 p-4 bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-xl hover:from-emerald-600 hover:to-green-700 transition-all duration-300 hover:shadow-lg group">
          <Package className="group-hover:scale-110 transition-transform duration-300" size={20} />
          <span className="font-medium">Add Product</span>
        </button>
        <button className="flex items-center justify-center gap-3 p-4 bg-gradient-to-r from-purple-500 to-indigo-600 text-white rounded-xl hover:from-purple-600 hover:to-indigo-700 transition-all duration-300 hover:shadow-lg group">
          <AlertCircle className="group-hover:scale-110 transition-transform duration-300" size={20} />
          <span className="font-medium">Stock Alerts</span>
        </button>
      </div>

      {/* Recent Activity Timeline */}
      <div className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-2xl p-6 border border-purple-100">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-lg">
            <LineChart className="text-white" size={20} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">Recent Activity</h3>
            <p className="text-sm text-gray-600">Latest inventory updates</p>
          </div>
        </div>
        
        <div className="space-y-3">
          <div className="flex items-center gap-3 p-3 bg-white/60 rounded-xl">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-900">New products added to inventory</p>
              <p className="text-xs text-gray-500">2 minutes ago</p>
            </div>
            <div className="text-xs font-bold text-green-600">+5</div>
          </div>
          
          <div className="flex items-center gap-3 p-3 bg-white/60 rounded-xl">
            <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-900">Low stock alert triggered</p>
              <p className="text-xs text-gray-500">15 minutes ago</p>
            </div>
            <div className="text-xs font-bold text-orange-600">-3</div>
          </div>
          
          <div className="flex items-center gap-3 p-3 bg-white/60 rounded-xl">
            <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-900">Inventory value updated</p>
              <p className="text-xs text-gray-500">1 hour ago</p>
            </div>
            <div className="text-xs font-bold text-blue-600">+₹12K</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const Dashboard = memo(DashboardComponent);