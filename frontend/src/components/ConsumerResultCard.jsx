import React, { useState } from 'react';
import { Share, ExternalLink, CheckCircle, XCircle } from 'lucide-react';

const VIOLATION_MAP = {
  "missing_mrp": "No price (MRP) is shown on this product",
  "missing_fssai": "This food product has no FSSAI food safety license",
  "missing_net_quantity": "The quantity or weight of contents is not listed",
  "missing_manufacturer": "No manufacturer name or address is provided",
  "missing_expiry": "No expiry or best before date is shown",
  "deceptive_discount": "The discount claim on this product may be misleading",
  "missing_ingredients": "Ingredients list is missing from this product"
};

const formatViolation = (rule) => {
  if (VIOLATION_MAP[rule.toLowerCase()]) {
    return VIOLATION_MAP[rule.toLowerCase()];
  }
  return rule.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());
};

export default function ConsumerResultCard({ data }) {
  const [copied, setCopied] = useState(false);

  const compliance = data.compliance || { score: 0, status: 'Fail', risk_level: 'High Risk' };
  const violations = data.violations ? data.violations.filter(v => v.rule !== 'AI Explanation') : [];
  
  const isPass = compliance.risk_level === 'Safe';
  const productId = data.id || data.product_id || (data.extracted_fields && data.extracted_fields.product_id);

  const handleShare = () => {
    if (!productId) return;
    const url = window.location.origin + "/check/" + productId;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden w-full max-w-[560px] mx-auto flex flex-col">
      {/* Verdict Banner */}
      <div className={`w-full py-5 px-6 flex items-center justify-center font-bold text-lg text-white shadow-sm ${isPass ? 'bg-emerald-500' : 'bg-red-500'}`}>
        {isPass ? (
          <><CheckCircle className="w-6 h-6 mr-3" /> This product looks compliant</>
        ) : (
          <><XCircle className="w-6 h-6 mr-3" /> Issues found with this product</>
        )}
      </div>

      <div className="p-8">
        {/* Score Section */}
        <div className="flex flex-col items-center mb-8">
          <span className="text-gray-500 font-semibold uppercase tracking-wider text-sm mb-2">Compliance Score</span>
          <div className="flex items-baseline">
            <span className={`text-6xl font-extrabold tracking-tighter ${isPass ? 'text-emerald-500' : 'text-red-500'}`}>
              {compliance.score.toFixed(0)}
            </span>
            <span className="text-2xl font-bold text-gray-400 ml-1">/100</span>
          </div>
        </div>

        {/* Issues List */}
        <div className="mb-8 bg-gray-50 p-6 rounded-2xl border border-gray-100">
          <h3 className="font-bold text-gray-900 mb-4 text-lg">Product Check Details</h3>
          {violations.length === 0 ? (
            <p className="text-emerald-700 font-medium bg-emerald-50 p-4 rounded-xl border border-emerald-100">
              No issues found. This product appears to meet basic Indian compliance requirements.
            </p>
          ) : (
            <ul className="space-y-3">
              {violations.map((v, i) => (
                <li key={i} className="flex items-start text-gray-700 font-medium">
                  <XCircle className="w-5 h-5 text-red-400 mr-3 mt-0.5 shrink-0" />
                  <span>{formatViolation(v.rule)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col space-y-4">
          <button 
            onClick={handleShare}
            className="w-full flex items-center justify-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 rounded-xl font-bold transition-all shadow-md shadow-indigo-200"
          >
            <Share className="w-5 h-5" />
            <span>{copied ? 'Link Copied!' : 'Share Result'}</span>
          </button>
          
          {productId && (
            <a 
              href={`/result/${productId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center space-x-2 bg-white border-2 border-gray-200 hover:border-gray-300 hover:bg-gray-50 text-gray-700 py-3 rounded-xl font-bold transition-all"
            >
              <span>Full technical report</span>
              <ExternalLink className="w-4 h-4 text-gray-400" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
