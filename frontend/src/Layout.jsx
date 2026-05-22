import React from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { Home, Package, Activity, AlertTriangle, Hexagon, Layers } from 'lucide-react';

export default function Layout() {
  const navItems = [
    { to: "/", icon: Home, label: "Dashboard" },
    { to: "/analyze", icon: Activity, label: "Analyze" },
    { to: "/bulk-scan", icon: Layers, label: "Bulk Scan" },
    { to: "/products", icon: Package, label: "Products" },
    { to: "/alerts", icon: AlertTriangle, label: "Alerts" }
  ];

  return (
    <div className="flex h-screen bg-[#FAFAFA] text-gray-900 antialiased selection:bg-gray-200">
      {/* Premium Sidebar */}
      <div className="w-[280px] bg-[#FAFAFA] border-r border-gray-100/50 flex flex-col pt-8 pb-6 px-4 shrink-0 transition-transform">
        <div className="flex items-center px-4 mb-10 space-x-3">
          <div className="bg-gray-900 rounded-2xl p-2.5 shrink-0 shadow-[0_8px_20px_rgba(0,0,0,0.15)]">
            <Hexagon className="w-6 h-6 text-white" />
          </div>
          <span className="text-2xl font-extrabold tracking-tight text-gray-900">CompliCheck.</span>
        </div>
        <nav className="flex-1 space-y-2">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center px-4 py-3.5 text-[15px] font-bold rounded-[22px] transition-all duration-300 ease-out group ${
                  isActive
                    ? "bg-gray-900 text-white shadow-[0_8px_30px_rgb(0,0,0,0.16)] scale-[1.02]"
                    : "text-gray-500 hover:bg-white hover:text-gray-900 hover:shadow-sm"
                }`
              }
            >
              <item.icon className="w-[22px] h-[22px] mr-3.5 stroke-[2.5px]" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        
        {/* Mocked Admin Profile */}
        <div className="mt-auto px-1 hover:-translate-y-1 transition-transform duration-300">
          <div className="flex items-center space-x-3 p-3 bg-white rounded-3xl border border-gray-100/60 shadow-sm cursor-pointer hover:shadow-md transition-all">
            <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-indigo-500 to-cyan-400 shrink-0 shadow-inner flex items-center justify-center text-white font-extrabold text-sm">
              PP
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-extrabold text-gray-900">Prathmesh Pattewar</span>
              <span className="text-[11px] font-bold tracking-wider uppercase text-gray-400">Admin Pro</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <header className="h-[96px] flex items-center px-8 lg:px-12 sticky top-0 z-10 backdrop-blur-xl bg-[#FAFAFA]/70 border-b border-transparent">
           <div className="flex items-center justify-between w-full">
            <h2 className="text-[22px] font-extrabold tracking-tight text-gray-800 hidden sm:block">Workspace Pulse</h2>
            <div className="flex items-center space-x-4 ml-auto">
              <button className="hidden sm:flex items-center space-x-2 hover:bg-white border border-transparent hover:border-gray-100 px-4 py-2.5 rounded-full hover:shadow-sm transition-all text-sm font-bold text-gray-600">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)] animate-pulse"></span>
                <span>System Secured</span>
              </button>
            </div>
           </div>
        </header>
        <main className="flex-1 overflow-x-hidden overflow-y-auto px-8 lg:px-12 pb-14 pt-2 fancy-scrollbar">
          <div className="max-w-[1400px] mx-auto w-full h-full flex flex-col">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
