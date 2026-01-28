import React from 'react';
import { LayoutDashboard, Package, IndianRupee, Home } from 'lucide-react';

interface SidebarProps {
  currentPage: string;
  onPageChange: (page: string) => void;
}

export function Sidebar({ currentPage, onPageChange }: SidebarProps) {
  const menuItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'inventory', label: 'Inventory', icon: Package },
    { id: 'sales', label: 'Sales', icon: IndianRupee },
  ];

  return (
    <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 bg-black/70 backdrop-blur-lg rounded-full p-2 shadow-xl z-50">
      <div className="flex items-center gap-2">
        {menuItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => onPageChange(id)}
            className={`group relative flex items-center justify-center p-3 rounded-full transition-all duration-300 ${
              currentPage === id
                ? 'bg-white text-purple-600 scale-110'
                : 'text-white/70 hover:text-white hover:bg-white/10'
            }`}
          >
            <Icon size={24} />
            <span className={`
              absolute -top-10 whitespace-nowrap px-3 py-1.5 
              bg-black/80 text-white text-sm rounded-lg
              opacity-0 group-hover:opacity-100 transition-opacity
              pointer-events-none
            `}>
              {label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}