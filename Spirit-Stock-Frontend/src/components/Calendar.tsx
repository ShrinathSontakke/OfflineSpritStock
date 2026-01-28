import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock } from 'lucide-react';

export function Calendar() {
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date());

  const today = new Date();
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Get first day of month and number of days
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);
  const firstDayWeekday = firstDayOfMonth.getDay();
  const daysInMonth = lastDayOfMonth.getDate();

  // Generate calendar days
  const calendarDays = [];
  
  // Previous month's trailing days
  const prevMonth = new Date(year, month - 1, 0);
  for (let i = firstDayWeekday - 1; i >= 0; i--) {
    calendarDays.push({
      day: prevMonth.getDate() - i,
      isCurrentMonth: false,
      date: new Date(year, month - 1, prevMonth.getDate() - i)
    });
  }
  
  // Current month days
  for (let day = 1; day <= daysInMonth; day++) {
    calendarDays.push({
      day,
      isCurrentMonth: true,
      date: new Date(year, month, day)
    });
  }
  
  // Next month's leading days
  const remainingDays = 42 - calendarDays.length;
  for (let day = 1; day <= remainingDays; day++) {
    calendarDays.push({
      day,
      isCurrentMonth: false,
      date: new Date(year, month + 1, day)
    });
  }

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      if (direction === 'prev') {
        newDate.setMonth(prev.getMonth() - 1);
      } else {
        newDate.setMonth(prev.getMonth() + 1);
      }
      return newDate;
    });
  };

  const handleDateClick = (date: Date) => {
    // Format date in local timezone to avoid timezone conversion issues
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dateString = `${year}-${month}-${day}`;
    navigate(`/sales?date=${dateString}`);
  };

  const isToday = (date: Date) => {
    return date.toDateString() === today.toDateString();
  };

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
      {/* Compact Calendar Header */}
      <div className="p-4 bg-gradient-to-r from-gray-50 via-purple-50 to-indigo-50 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-gradient-to-r from-purple-500 to-indigo-600 rounded-lg shadow-md">
              <CalendarIcon className="text-white" size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                {monthNames[month]} {year}
              </h3>
              <p className="text-xs text-gray-600">Click date to view sales</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => navigateMonth('prev')}
              className="p-1.5 hover:bg-white rounded-lg transition-all duration-200 border border-gray-200 hover:shadow-sm hover:scale-105 group"
            >
              <ChevronLeft size={14} className="text-gray-600 group-hover:text-purple-600 transition-colors" />
            </button>
            <button
              onClick={() => navigateMonth('next')}
              className="p-1.5 hover:bg-white rounded-lg transition-all duration-200 border border-gray-200 hover:shadow-sm hover:scale-105 group"
            >
              <ChevronRight size={14} className="text-gray-600 group-hover:text-purple-600 transition-colors" />
            </button>
          </div>
        </div>
      </div>

      {/* Compact Calendar Grid */}
      <div className="p-3">
        {/* Week Days Header */}
        <div className="grid grid-cols-7 mb-2">
          {weekDays.map((day) => (
            <div key={day} className="p-1 text-center">
              <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">
                {day}
              </span>
            </div>
          ))}
        </div>

        {/* Calendar Days */}
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((dayInfo, index) => {
            const { day, isCurrentMonth, date } = dayInfo;
            const todayClass = isToday(date);

            return (
              <button
                key={index}
                onClick={() => handleDateClick(date)}
                disabled={!isCurrentMonth}
                className={`
                  relative p-1 h-8 flex items-center justify-center text-xs font-semibold transition-all duration-200 rounded-lg group
                  ${!isCurrentMonth 
                    ? 'text-gray-300 cursor-not-allowed bg-gray-50/50' 
                    : 'text-gray-700 hover:bg-gradient-to-br hover:from-purple-50 hover:to-indigo-50 hover:text-purple-700 cursor-pointer hover:shadow-sm hover:scale-105'
                  }
                  ${todayClass && isCurrentMonth 
                    ? 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold shadow-md ring-1 ring-blue-200' 
                    : ''
                  }
                `}
              >
                <span className="relative z-10">{day}</span>
                
                {/* Today indicator */}
                {todayClass && (
                  <div className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-yellow-400 rounded-full shadow-sm animate-pulse"></div>
                )}
                
                {/* Hover effect for current month days */}
                {isCurrentMonth && !todayClass && (
                  <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-indigo-500/10 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200"></div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Quick Actions */}
      <div className="p-3 bg-gradient-to-r from-gray-50 to-purple-50/30 border-t border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 text-xs text-gray-600">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full shadow-sm"></div>
              <span className="font-medium">Today</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 bg-gradient-to-r from-purple-500 to-indigo-600 rounded-full shadow-sm"></div>
              <span className="font-medium">Current</span>
            </div>
          </div>
          
          <button
            onClick={() => {
              setCurrentDate(new Date());
            }}
            className="flex items-center gap-1 px-3 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg hover:from-purple-700 hover:to-indigo-700 transition-all duration-200 text-xs font-medium shadow-sm hover:shadow-md hover:scale-105 group"
          >
            <span>Today</span>
            <CalendarIcon size={12} className="group-hover:scale-110 transition-transform" />
          </button>
        </div>
      </div>
    </div>
  );
}