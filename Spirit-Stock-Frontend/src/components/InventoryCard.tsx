import React, { memo, useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Liquor } from '../types';

interface InventoryCardProps {
  item: Liquor;
}

const InventoryCardComponent: React.FC<InventoryCardProps> = ({ item }) => {
  // Memoize expensive calculations
  const { isLowStock, stockColor, stockText } = useMemo(() => {
    const isLow = item.quantity <= item.threshold;
    return {
      isLowStock: isLow,
      stockColor: isLow ? 'text-amber-600' : 'text-green-600',
      stockText: `${item.quantity} units`
    };
  }, [item.quantity, item.threshold]);

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden transition-transform hover:scale-[1.02]">
      <div className="h-48 overflow-hidden">
        <img 
          src={item.image} 
          alt={item.name} 
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
      <div className="p-4">
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-lg font-semibold">{item.name}</h3>
          {isLowStock && (
            <AlertTriangle className="text-amber-500" size={20} />
          )}
        </div>
        <p className="text-gray-600 text-sm mb-2">{item.brand}</p>
        <p className="text-gray-500 text-sm mb-3">{item.description}</p>
        <div className="flex justify-between items-center">
          <div>
            <p className="text-sm text-gray-600">In Stock</p>
            <p className={`font-semibold ${stockColor}`}>
              {stockText}
            </p>
          </div>
          <p className="text-lg font-bold">${item.price}</p>
        </div>
      </div>
    </div>
  );
};

export const InventoryCard = memo(InventoryCardComponent);