import React from 'react';
import { GlassWater, LogOut, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getUserData, clearAuthTokens } from '../utils/auth';

export function Header() {
  const navigate = useNavigate();
  const user = getUserData();
  
  // Get shop name from user data
  const shopName = user?.shop_name || 'Lucky Wine Shop';
  
  const handleLogout = () => {
    clearAuthTokens();
    navigate('/login');
  };

  return (
    <header className="relative bg-gradient-to-r from-slate-900 via-purple-900 to-indigo-900 text-white shadow-2xl border-b border-purple-500/20">
      {/* Premium overlay effect */}
      <div className="absolute inset-0 bg-gradient-to-r from-purple-500/10 via-transparent to-indigo-500/10"></div>
      
      {/* Subtle pattern overlay */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute inset-0" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.1'%3E%3Ccircle cx='30' cy='30' r='1'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          backgroundSize: '60px 60px'
        }}></div>
      </div>

      <div className="relative z-10 container mx-auto px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            {/* Enhanced logo with glow effect */}
            <div className="relative">
              <div className="absolute inset-0 bg-purple-400/20 blur-xl rounded-full"></div>
              <div className="relative bg-gradient-to-br from-purple-500 to-indigo-600 p-3 rounded-xl shadow-lg border border-purple-400/30">
                <GlassWater size={28} className="text-white drop-shadow-sm" />
              </div>
            </div>
            
            {/* Enhanced text layout */}
            <div className="flex flex-col space-y-1">
              <span className="text-2xl font-bold text-white tracking-tight drop-shadow-sm">
                {shopName}
              </span>
              <div className="flex items-center space-x-2">
              <div className="w-8 h-px bg-gradient-to-l from-purple-400/50 to-transparent"></div>
                <h1 className="text-xs font-medium text-purple-200/70 tracking-wider uppercase">
                  Spirit Stocks
                </h1>
                <div className="w-8 h-px bg-gradient-to-r from-purple-400/50 to-transparent"></div>
              </div>
            </div>
          </div>

          {/* Premium right side element */}
          <div className="flex items-center space-x-4">
            {/* <div className="hidden md:flex items-center space-x-2 text-purple-200/60 text-sm">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              <span className="font-medium">System Online</span>
            </div> */}
            
            {/* User info */}
            {user && (
              <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-2 bg-purple-500/20 backdrop-blur-sm border border-purple-400/30 rounded-full px-3 py-1.5">
                  <User size={14} className="text-purple-200" />
                  <span className="text-xs font-medium text-purple-200">
                    {user.username}
                  </span>
                </div>
                
                {/* Logout button */}
                <button
                  onClick={handleLogout}
                  className="flex items-center space-x-1 bg-red-500/20 hover:bg-red-500/30 backdrop-blur-sm border border-red-400/30 rounded-full px-3 py-1.5 transition-all duration-200 group"
                  title="Logout"
                >
                  <LogOut size={14} className="text-red-200 group-hover:text-red-100 transition-colors" />
                  <span className="text-xs font-medium text-red-200 group-hover:text-red-100 transition-colors">
                    Logout
                  </span>
                </button>
              </div>
            )}
            
            {/* Premium badge */}
            {/* <div className="bg-gradient-to-r from-purple-500/20 to-indigo-500/20 backdrop-blur-sm border border-purple-400/30 rounded-full px-4 py-2">
              <span className="text-xs font-semibold text-purple-200 tracking-wider uppercase">
                Premium
              </span>
            </div> */}
          </div>
        </div>
      </div>
    </header>
  );
}