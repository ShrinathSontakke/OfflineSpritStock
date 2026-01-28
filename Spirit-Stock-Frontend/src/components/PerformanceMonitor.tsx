import React, { useEffect, useRef, useState } from 'react';
import { Zap, Clock, TrendingUp, Activity, Search, Filter } from 'lucide-react';

interface PerformanceMetrics {
  renderTime: number;
  searchTime: number;
  filterTime: number;
  memoryUsage: number;
  cacheHitRate: number;
}

interface PerformanceMonitorProps {
  isVisible?: boolean;
  onMetricsUpdate?: (metrics: PerformanceMetrics) => void;
}

export const PerformanceMonitor: React.FC<PerformanceMonitorProps> = ({ 
  isVisible = false, 
  onMetricsUpdate 
}) => {
  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    renderTime: 0,
    searchTime: 0,
    filterTime: 0,
    memoryUsage: 0,
    cacheHitRate: 0
  });
  
  const renderStartTime = useRef<number>(0);
  const searchStartTime = useRef<number>(0);
  const filterStartTime = useRef<number>(0);

  // Measure render performance
  useEffect(() => {
    renderStartTime.current = performance.now();
    
    return () => {
      const renderTime = performance.now() - renderStartTime.current;
      setMetrics(prev => ({ ...prev, renderTime }));
      onMetricsUpdate?.({ ...metrics, renderTime });
    };
  });

  // Measure search performance
  const startSearchTimer = () => {
    searchStartTime.current = performance.now();
  };

  const endSearchTimer = () => {
    const searchTime = performance.now() - searchStartTime.current;
    setMetrics(prev => ({ ...prev, searchTime }));
    onMetricsUpdate?.({ ...metrics, searchTime });
  };

  // Measure filter performance
  const startFilterTimer = () => {
    filterStartTime.current = performance.now();
  };

  const endFilterTimer = () => {
    const filterTime = performance.now() - filterStartTime.current;
    setMetrics(prev => ({ ...prev, filterTime }));
    onMetricsUpdate?.({ ...metrics, filterTime });
  };

  // Monitor memory usage
  useEffect(() => {
    const updateMemoryUsage = () => {
      if ('memory' in performance) {
        const memory = (performance as any).memory;
        const memoryUsage = Math.round(memory.usedJSHeapSize / 1024 / 1024); // MB
        setMetrics(prev => ({ ...prev, memoryUsage }));
        onMetricsUpdate?.({ ...metrics, memoryUsage });
      }
    };

    const interval = setInterval(updateMemoryUsage, 5000);
    return () => clearInterval(interval);
  }, [onMetricsUpdate, metrics]);

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-4 left-4 bg-white/90 backdrop-blur-sm rounded-xl shadow-lg border border-gray-200 p-4 z-50">
      <div className="flex items-center gap-2 mb-3">
        <Activity className="h-4 w-4 text-purple-600" />
        <h3 className="text-sm font-semibold text-gray-900">Performance</h3>
      </div>
      
      <div className="space-y-2 text-xs">
        <div className="flex items-center gap-2">
          <Clock className="h-3 w-3 text-blue-500" />
          <span className="text-gray-600">Render:</span>
          <span className="font-mono text-gray-900">{metrics.renderTime.toFixed(2)}ms</span>
        </div>
        
        <div className="flex items-center gap-2">
          <Search className="h-3 w-3 text-green-500" />
          <span className="text-gray-600">Search:</span>
          <span className="font-mono text-gray-900">{metrics.searchTime.toFixed(2)}ms</span>
        </div>
        
        <div className="flex items-center gap-2">
          <Filter className="h-3 w-3 text-orange-500" />
          <span className="text-gray-600">Filter:</span>
          <span className="font-mono text-gray-900">{metrics.filterTime.toFixed(2)}ms</span>
        </div>
        
        <div className="flex items-center gap-2">
          <TrendingUp className="h-3 w-3 text-purple-500" />
          <span className="text-gray-600">Memory:</span>
          <span className="font-mono text-gray-900">{metrics.memoryUsage}MB</span>
        </div>
        
        <div className="flex items-center gap-2">
          <Zap className="h-3 w-3 text-yellow-500" />
          <span className="text-gray-600">Cache:</span>
          <span className="font-mono text-gray-900">{metrics.cacheHitRate.toFixed(1)}%</span>
        </div>
      </div>
    </div>
  );
};

// Export timer functions for use in other components
export const performanceTimers = {
  startSearch: () => {
    // This will be called from the parent component
  },
  endSearch: () => {
    // This will be called from the parent component
  },
  startFilter: () => {
    // This will be called from the parent component
  },
  endFilter: () => {
    // This will be called from the parent component
  }
};
