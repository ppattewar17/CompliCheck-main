import React, { useState, useEffect } from 'react';
import { Package, CheckCircle, AlertTriangle, ShieldAlert } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend } from 'recharts';

export default function Dashboard() {
  const [stats, setStats] = useState({ total_products: 0, compliance_percent: 0, violations_count: 0 });
  const [surveillance, setSurveillance] = useState({ categories: [], top_offenders: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('http://localhost:8000/api/products/stats').then(res => res.json()),
      fetch('http://localhost:8000/api/products/surveillance/stats').then(res => res.json())
    ]).then(([statsData, surveillanceData]) => {
      setStats(statsData);
      setSurveillance(surveillanceData);
      setLoading(false);
    }).catch(err => {
      console.error(err);
      setLoading(false);
    });
  }, []);

  const chartData = [
    { name: 'Compliant', value: stats.compliance_percent, color: '#10b981' },
    { name: 'Non-Compliant', value: 100 - stats.compliance_percent, color: '#ef4444' }
  ];

  if (loading) return <div className="text-gray-500 pt-10 pl-4 font-bold">Loading metrics...</div>;

  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between mb-8">
        <div>
          <h1 className="text-[32px] font-extrabold text-gray-900 tracking-tight">Analytics Overview</h1>
          <p className="text-sm font-bold text-gray-400 uppercase tracking-widest mt-1">Real-Time Surveillance</p>
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
        <StatCard title="Total Audited" value={stats.total_products} icon={<Package />} color="blue" />
        <StatCard title="Health Rating" value={`${stats.compliance_percent}%`} icon={<CheckCircle />} color="green" />
        <StatCard title="Violations Blocked" value={stats.violations_count} icon={<AlertTriangle />} color="red" />
      </div>
      
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 lg:gap-8">
        {/* Sleek Bar Chart Panel */}
        <div className="bg-white p-8 rounded-[36px] shadow-[0_8px_40px_rgba(0,0,0,0.03)] flex flex-col relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-gradient-to-bl from-blue-50 to-transparent rounded-full transform translate-x-1/2 -translate-y-1/2 opacity-50 z-0"></div>
          <h3 className="text-xl font-extrabold text-gray-900 mb-8 relative z-10 flex items-center">
            <span className="w-2 h-6 bg-blue-500 rounded-full mr-3"></span> Global Compliance Distribution
          </h3>
          <div className="w-full h-[280px] relative z-10">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
                <XAxis dataKey="name" stroke="#9ca3af" axisLine={false} tickLine={false} tick={{fontWeight: 700}} dy={15} />
                <Tooltip cursor={{fill: '#f9fafb'}} contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 30px -5px rgba(0,0,0,0.1)', fontWeight: 'bold' }} />
                <Bar dataKey="value" radius={[12, 12, 0, 0]} maxBarSize={60}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Sleek Pie Chart Panel */}
        <div className="bg-white p-8 rounded-[36px] shadow-[0_8px_40px_rgba(0,0,0,0.03)] flex flex-col relative overflow-hidden">
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-gradient-to-bl from-purple-50 to-transparent rounded-full transform translate-x-1/2 -translate-y-1/2 opacity-50 z-0"></div>
          <h3 className="text-xl font-extrabold text-gray-900 mb-8 relative z-10 flex items-center">
             <span className="w-2 h-6 bg-purple-500 rounded-full mr-3"></span> Category-wise Violations
          </h3>
          <div className="w-full h-[280px] relative z-10">
            {surveillance.categories.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={surveillance.categories} dataKey="value" nameKey="name" cx="50%" cy="45%" innerRadius={70} outerRadius={100} paddingAngle={4}>
                    {surveillance.categories.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={['#111827', '#6366f1', '#ec4899', '#f59e0b', '#10b981', '#8b5cf6'][index % 6]} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 30px -5px rgba(0,0,0,0.1)', fontWeight: 'bold' }} />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontWeight: 700, fontSize: '13px' }}/>
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-gray-400 font-bold">No category violations data.</div>
            )}
          </div>
        </div>
      </div>

      {/* Dark Minimalist High Contrast Block */}
      <div className="bg-[#111827] p-10 rounded-[36px] shadow-[0_20px_50px_rgba(0,0,0,0.15)] relative overflow-hidden mt-8">
        <div className="absolute top-0 right-0 w-96 h-96 bg-red-500 rounded-full mix-blend-screen filter blur-[120px] opacity-20 transform translate-x-1/3 -translate-y-1/3"></div>
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-500 rounded-full mix-blend-screen filter blur-[100px] opacity-10 transform -translate-x-1/2 translate-y-1/2"></div>
        
        <div className="flex items-center mb-8 relative z-10">
          <div className="bg-red-500/20 p-3 rounded-2xl mr-4">
             <ShieldAlert className="w-8 h-8 text-red-500 stroke-[2px]" />
          </div>
          <div>
            <h3 className="text-2xl font-extrabold text-white tracking-tight">Top Repeat Offenders</h3>
            <p className="text-gray-400 text-sm font-semibold mt-0.5 tracking-wide">AI Seller Intelligence Network</p>
          </div>
        </div>
        
        {surveillance.top_offenders.length > 0 ? (
          <div className="relative z-10 rounded-3xl overflow-hidden bg-white/5 border border-white/10 backdrop-blur-md">
            <table className="min-w-full">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="px-8 py-5 text-left text-xs font-bold text-gray-500 uppercase tracking-widest">Manufacturer / Brand</th>
                  <th className="px-8 py-5 text-right text-xs font-bold text-gray-500 uppercase tracking-widest">Total Strikes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {surveillance.top_offenders.map((offender, idx) => (
                  <tr key={idx} className="hover:bg-white/[0.03] transition-colors group">
                    <td className="px-8 py-6 whitespace-nowrap text-[15px] font-bold text-white flex items-center">
                      <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center mr-4 text-xs text-gray-400 group-hover:bg-red-500/30 group-hover:text-red-400 transition-colors">{idx + 1}</div>
                      {offender.name}
                    </td>
                    <td className="px-8 py-6 whitespace-nowrap text-[16px] text-red-400 font-extrabold text-right">
                       {offender.value} Incidents
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-gray-500 italic font-medium relative z-10">No repeat offenders detected yet in the network.</p>
        )}
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, color }) {
  const colorMap = {
    blue: 'from-blue-500 to-indigo-600 shadow-[0_10px_20px_rgba(59,130,246,0.3)]',
    green: 'from-emerald-400 to-green-600 shadow-[0_10px_20px_rgba(16,185,129,0.3)]',
    red: 'from-red-400 to-rose-600 shadow-[0_10px_20px_rgba(239,68,68,0.3)]',
  };

  return (
    <div className="bg-white rounded-[32px] shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-8 flex flex-col justify-between hover:shadow-[0_20px_40px_rgb(0,0,0,0.06)] transition-all duration-300 transform hover:-translate-y-1 border border-gray-100/50">
      <div className="flex items-center justify-between mb-8">
        <div className={`p-4 rounded-[20px] bg-gradient-to-br text-white ${colorMap[color]} shrink-0 flex items-center justify-center relative overflow-hidden`}>
           <div className="absolute inset-0 bg-white opacity-20 transform -translate-x-full rotate-45"></div>
           {React.cloneElement(icon, { className: "w-7 h-7 stroke-[2.5px] relative z-10" })}
        </div>
      </div>
      <div>
        <h3 className="text-xs font-extrabold text-gray-400 tracking-widest uppercase mb-1">{title}</h3>
        <p className="text-[40px] leading-none font-extrabold text-gray-900 tracking-tighter">{value}</p>
      </div>
    </div>
  );
}
