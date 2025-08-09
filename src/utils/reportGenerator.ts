import type { Load, Project } from '@/types/schema';
import {
  calculateDemand,
  selectMinimumTransformer,
  calculateTransformerCurrents,
  getTransformerStatus,
  calculateLoadPower,
  hpToKw,
  getProtectionDevices,
  selectBusbarByDimensions,
  calculateNeutralBusbar,
  calculateTransformerEarthingArea
} from './calculations';
import html2pdf from 'html2pdf.js';


export interface ReportData {
  project: Project;
  loads: Load[];
  futureAdditionPercentage: number;
  areaSqM?: number;
  unitLoadWPerSqM?: number;
  primaryVoltage: number;
  secondaryVoltage: number;
  faultLevelKVA: number;
}

export function generatePDFReport(data: ReportData): string {
  const { project, loads, primaryVoltage, secondaryVoltage, faultLevelKVA, futureAdditionPercentage, areaSqM, unitLoadWPerSqM } = data;

  if (loads.length === 0) {
    throw new Error('No loads available for report generation');
  }

  const demandResults = calculateDemand(loads);
  const transformerResults = selectMinimumTransformer({
    currentDemandKw: demandResults.totalDemand,
    areaSqM,
    unitLoadWPerSqM,
    loads,
    futureAdditionPercentage
  });
  const { primaryCurrent, secondaryCurrent, primaryFaultCurrent } = calculateTransformerCurrents(
    transformerResults.result.recommendedTransformer.kva,
    primaryVoltage,
    secondaryVoltage,
    faultLevelKVA
  );
  const protectionResults = getProtectionDevices(
    transformerResults.result.recommendedTransformer.kva,
    primaryVoltage,
    secondaryVoltage,
    faultLevelKVA,
    5 //impedance
  );

  // Busbar calculations
  const copperBusbar = selectBusbarByDimensions(secondaryCurrent, 'copper');
  const aluminumBusbar = selectBusbarByDimensions(secondaryCurrent, 'aluminum');

  // Neutral busbar calculations
  const neutralBusbarIndustrial = calculateNeutralBusbar(secondaryCurrent, 'industrial_balanced', 'copper');
  const neutralBusbarCommercial = calculateNeutralBusbar(secondaryCurrent, 'mixed_commercial', 'copper');
  const neutralBusbarDataCenter = calculateNeutralBusbar(secondaryCurrent, 'data_center', 'copper');

  // Transformer earthing calculation using primary fault current
  const earthingCalc = calculateTransformerEarthingArea({
    shortCircuitKA: primaryFaultCurrent ? primaryFaultCurrent / 1000 : faultLevelKVA / (Math.sqrt(3) * primaryVoltage / 1000),
    faultClearingTimeSec: 1,
    material: 'copper'
  });

  // Neutral earthing calculation using secondary fault current
  const neturalEarthingCalc = calculateTransformerEarthingArea({
    shortCircuitKA: protectionResults.secondaryFaultCurrent ? protectionResults.secondaryFaultCurrent / 1000 : 0.001,
    faultClearingTimeSec: 1,
    material: 'copper'
  });

  const utilizationStatus = getTransformerStatus(transformerResults.result.recommendedTransformer.utilization);

  // Generate professional compact HTML report optimized for PDF
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Electrical Load Calculation Report - ${project.name}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
    
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    :root {
      --primary-blue: #1e40af;
      --primary-dark: #1e3a8a;
      --secondary-blue: #3b82f6;
      --accent-orange: #f59e0b;
      --success-green: #10b981;
      --warning-amber: #f59e0b;
      --error-red: #ef4444;
      --neutral-50: #f8fafc;
      --neutral-100: #f1f5f9;
      --neutral-200: #e2e8f0;
      --neutral-300: #cbd5e1;
      --neutral-400: #94a3b8;
      --neutral-500: #64748b;
      --neutral-600: #475569;
      --neutral-700: #334155;
      --neutral-800: #1e293b;
      --neutral-900: #0f172a;
    }
    
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 11px;
      line-height: 1.4;
      color: var(--neutral-800);
      background: white;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
    
    .container {
      width: 100%;
      padding: 20px;
      background: white;
    }
    
    /* Typography optimized for PDF */
    .h1 { font-size: 24px; font-weight: 700; color: var(--primary-blue); margin-bottom: 8px; text-align: center; }
    .h2 { font-size: 16px; font-weight: 600; color: var(--neutral-800); margin-bottom: 10px; border-bottom: 2px solid var(--primary-blue); padding-bottom: 4px; }
    .h3 { font-size: 14px; font-weight: 600; color: var(--neutral-700); margin-bottom: 8px; }
    .h4 { font-size: 12px; font-weight: 600; color: var(--neutral-700); margin-bottom: 6px; }
    .subtitle { font-size: 14px; color: var(--neutral-500); font-weight: 400; text-align: center; margin-bottom: 16px; }
    .text-sm { font-size: 10px; }
    .text-xs { font-size: 9px; }
    
    /* Layout optimized for PDF */
    .grid { display: grid; gap: 10px; }
    .grid-2 { grid-template-columns: 1fr 1fr; }
    .grid-3 { grid-template-columns: repeat(3, 1fr); }
    .grid-4 { grid-template-columns: repeat(4, 1fr); }
    .flex { display: flex; }
    .flex-between { justify-content: space-between; }
    .flex-center { align-items: center; }
    .flex-col { flex-direction: column; }
    
    /* Spacing optimized for PDF */
    .mb-2 { margin-bottom: 6px; }
    .mb-3 { margin-bottom: 10px; }
    .mb-4 { margin-bottom: 14px; }
    .mb-6 { margin-bottom: 20px; }
    .mt-4 { margin-top: 14px; }
    .p-3 { padding: 10px; }
    .p-4 { padding: 14px; }
    .px-3 { padding-left: 10px; padding-right: 10px; }
    .py-2 { padding-top: 6px; padding-bottom: 6px; }
    
    /* Components optimized for PDF */
    .card {
      background: white;
      border: 1px solid var(--neutral-300);
      border-radius: 6px;
      padding: 12px;
      margin-bottom: 10px;
      page-break-inside: avoid;
    }
    
    .card-compact {
      padding: 10px;
      border-radius: 4px;
      border: 1px solid var(--neutral-200);
      background: var(--neutral-50);
    }
    
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 6px;
      border-radius: 10px;
      font-size: 9px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.025em;
    }
    
    .badge-success { background: #dcfce7; color: #166534; }
    .badge-warning { background: #fef3c7; color: #92400e; }
    .badge-error { background: #fee2e2; color: #991b1b; }
    .badge-info { background: #dbeafe; color: #1e40af; }
    .badge-neutral { background: var(--neutral-100); color: var(--neutral-600); }
    
    /* Header */
    .header {
      text-align: center;
      padding-bottom: 16px;
      border-bottom: 3px solid var(--primary-blue);
      margin-bottom: 20px;
      page-break-after: avoid;
    }
    
    /* Project Info */
    .project-info {
      background: linear-gradient(135deg, var(--neutral-50) 0%, white 100%);
      border: 1px solid var(--neutral-300);
      border-left: 4px solid var(--primary-blue);
      border-radius: 6px;
      padding: 14px;
      margin-bottom: 16px;
      page-break-inside: avoid;
    }
    
    .info-row {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
      border-bottom: 1px dotted var(--neutral-200);
    }
    
    .info-row:last-child { border-bottom: none; }
    
    .info-label {
      font-weight: 500;
      color: var(--neutral-600);
      font-size: 11px;
    }
    
    .info-value {
      font-weight: 600;
      color: var(--neutral-800);
      font-size: 11px;
    }
    
    /* Summary Cards */
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 16px;
      page-break-inside: avoid;
    }
    
    .summary-card {
      background: white;
      border: 2px solid var(--neutral-200);
      border-radius: 6px;
      padding: 12px;
      text-align: center;
      position: relative;
      overflow: hidden;
    }
    
    .summary-card::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
    }
    
    .summary-card.essential::before { background: var(--error-red); }
    .summary-card.non-essential::before { background: var(--secondary-blue); }
    .summary-card.lighting::before { background: var(--accent-orange); }
    .summary-card.total::before { background: var(--primary-blue); }
    
    .summary-value {
      font-size: 20px;
      font-weight: 700;
      margin-bottom: 4px;
      line-height: 1;
    }
    
    .summary-label {
      font-size: 9px;
      font-weight: 500;
      color: var(--neutral-500);
      text-transform: uppercase;
      letter-spacing: 0.025em;
    }
    
    /* Tables optimized for PDF */
    .table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid var(--neutral-300);
      border-radius: 6px;
      overflow: hidden;
      font-size: 10px;
      margin-bottom: 16px;
      page-break-inside: auto;
    }
    
    .table th {
      background: linear-gradient(135deg, var(--neutral-200) 0%, var(--neutral-100) 100%);
      padding: 8px 6px;
      text-align: left;
      font-weight: 600;
      font-size: 9px;
      color: var(--neutral-700);
      text-transform: uppercase;
      letter-spacing: 0.025em;
      border-bottom: 1px solid var(--neutral-300);
      page-break-inside: avoid;
    }
    
    .table td {
      padding: 6px;
      border-bottom: 1px solid var(--neutral-200);
      vertical-align: middle;
    }
    
    .table tbody tr:nth-child(even) {
      background: var(--neutral-50);
    }
    
    .table tbody tr:last-child td {
      border-bottom: none;
    }
    
    /* Load Types */
    .load-type {
      padding: 2px 5px;
      border-radius: 3px;
      font-size: 8px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.025em;
    }
    
    .load-type.essential { background: #fee2e2; color: #991b1b; }
    .load-type.non_essential { background: #dbeafe; color: #1e40af; }
    .load-type.lighting { background: #fef3c7; color: #92400e; }
    
    /* Transformer Section */
    .transformer-highlight {
      background: linear-gradient(135deg, var(--success-green) 0%, #059669 100%);
      color: white;
      padding: 16px;
      border-radius: 8px;
      margin-bottom: 12px;
      text-align: center;
      page-break-inside: avoid;
    }
    
    .transformer-rating {
      font-size: 28px;
      font-weight: 800;
      margin-bottom: 6px;
      text-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }
    
    .transformer-subtitle {
      font-size: 12px;
      opacity: 0.9;
      font-weight: 500;
    }
    
    .transformer-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      page-break-inside: avoid;
    }
    
    .spec-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px 12px;
    }
    
    .spec-item {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
      font-size: 11px;
    }
    
    .spec-label {
      color: var(--neutral-600);
      font-weight: 500;
    }
    
    .spec-value {
      font-weight: 600;
      color: var(--neutral-800);
    }
    
    /* Current Display */
    .current-display {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-top: 12px;
      page-break-inside: avoid;
    }
    
    .current-card {
      background: linear-gradient(135deg, #f8fafc 0%, white 100%);
      border: 1px solid var(--neutral-300);
      border-radius: 6px;
      padding: 12px;
      text-align: center;
    }
    
    .current-value {
      font-size: 22px;
      font-weight: 700;
      color: var(--primary-blue);
      margin-bottom: 3px;
      line-height: 1;
    }
    
    .current-label {
      font-size: 10px;
      font-weight: 500;
      color: var(--neutral-600);
      margin-bottom: 2px;
    }
    
    .current-voltage {
      font-size: 8px;
      color: var(--neutral-400);
    }
    
    /* Protection Grid */
    .protection-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      page-break-inside: avoid;
    }
    
    .protection-card {
      background: var(--neutral-50);
      border: 1px solid var(--neutral-200);
      border-radius: 6px;
      padding: 12px;
    }
    
    .protection-title {
      font-weight: 600;
      color: var(--primary-blue);
      margin-bottom: 8px;
      font-size: 12px;
    }
    
    .protection-item {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
      font-size: 11px;
      border-bottom: 1px dotted var(--neutral-200);
    }
    
    .protection-item:last-child { border-bottom: none; }
    
    /* Busbar Section */
    .busbar-comparison {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      page-break-inside: avoid;
    }
    
    .busbar-card {
      border: 1px solid var(--neutral-300);
      border-radius: 6px;
      overflow: hidden;
    }
    
    .busbar-header {
      padding: 10px 12px;
      font-weight: 600;
      font-size: 12px;
    }
    
    .busbar-copper { background: #fef3c7; color: #92400e; }
    .busbar-aluminum { background: var(--neutral-100); color: var(--neutral-700); }
    
    .busbar-content {
      padding: 12px;
      background: white;
    }
    
    /* Neutral Busbar */
    .neutral-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      page-break-inside: avoid;
    }
    
    .neutral-card {
      border: 1px solid var(--neutral-300);
      border-radius: 6px;
      overflow: hidden;
      font-size: 10px;
    }
    
    .neutral-header {
      padding: 8px 10px;
      font-weight: 600;
      font-size: 10px;
    }
    
    .neutral-industrial { background: #fee2e2; color: #991b1b; }
    .neutral-commercial { background: #dbeafe; color: #1e40af; }
    .neutral-datacenter { background: #dcfce7; color: #166534; }
    
    .neutral-content {
      padding: 10px;
      background: white;
    }
    
    /* Earthing Section */
    .earthing-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      page-break-inside: avoid;
    }
    
    .earthing-params {
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 6px;
      padding: 12px;
    }
    
    .earthing-results {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 6px;
      padding: 12px;
    }
    
    .earthing-title {
      font-weight: 600;
      margin-bottom: 8px;
      font-size: 12px;
    }
    
    .earthing-params .earthing-title { color: #92400e; }
    .earthing-results .earthing-title { color: #166534; }
    
    .earthing-highlight {
      background: rgba(255, 255, 255, 0.8);
      border-radius: 4px;
      padding: 6px;
      margin: 6px 0;
      text-align: center;
    }
    
    .earthing-size {
      font-size: 14px;
      font-weight: 700;
      color: var(--primary-blue);
    }
    
    /* Notes */
    .note {
      background: #fef3c7;
      border: 1px solid #fde68a;
      border-radius: 4px;
      padding: 8px;
      font-size: 10px;
      color: #92400e;
      margin-top: 8px;
      page-break-inside: avoid;
    }
    
    .compliance-note {
      background: var(--neutral-50);
      border: 1px solid var(--neutral-300);
      border-radius: 6px;
      padding: 12px;
      margin-top: 12px;
      page-break-inside: avoid;
    }
    
    .compliance-title {
      font-weight: 600;
      color: var(--neutral-800);
      margin-bottom: 6px;
      font-size: 12px;
    }
    
    .compliance-list {
      list-style: none;
      padding: 0;
      margin: 0;
      font-size: 10px;
      line-height: 1.4;
      color: var(--neutral-600);
    }
    
    .compliance-list li {
      padding: 2px 0;
      padding-left: 12px;
      position: relative;
    }
    
    .compliance-list li::before {
      content: '•';
      position: absolute;
      left: 0;
      color: var(--primary-blue);
      font-weight: bold;
    }
    
    /* Footer */
    .footer {
      margin-top: 24px;
      padding-top: 12px;
      border-top: 1px solid var(--neutral-300);
      text-align: center;
      font-size: 9px;
      color: var(--neutral-500);
      page-break-inside: avoid;
    }
    
    /* Page break controls */
    .page-break-before { page-break-before: always; }
    .page-break-after { page-break-after: always; }
    .page-break-inside-avoid { page-break-inside: avoid; }
    
    /* Section spacing for PDF */
    .section {
      margin-bottom: 20px;
      page-break-inside: avoid;
    }
    
    /* Ensure consistent rendering */
    * {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <div class="h1">Electrical Load Calculation Report</div>
      <div class="subtitle">Professional Electrical Design Analysis</div>
    </div>

    <!-- Project Information -->
    <div class="project-info section">
      <div class="h3">Project Information</div>
      <div class="grid grid-2">
        <div>
          <div class="info-row">
            <span class="info-label">Project Number:</span>
            <span class="info-value">${project.projectNumber || 'N/A'}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Project Name:</span>
            <span class="info-value">${project.name || 'N/A'}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Client:</span>
            <span class="info-value">${project.clientName || 'N/A'}</span>
          </div>
        </div>
        <div>
          <div class="info-row">
            <span class="info-label">Engineer:</span>
            <span class="info-value">${project.engineer || 'N/A'}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Location:</span>
            <span class="info-value">${project.location || 'N/A'}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Date:</span>
            <span class="info-value">${project.date || new Date().toLocaleDateString()}</span>
          </div>
        </div>
      </div>
      ${areaSqM && unitLoadWPerSqM ? `
      <div class="grid grid-2 mt-4" style="padding-top: 8px; border-top: 1px solid var(--neutral-200);">
        <div class="info-row">
          <span class="info-label">Building Area:</span>
          <span class="info-value">${areaSqM.toFixed(1)} m²</span>
        </div>
        <div class="info-row">
          <span class="info-label">Unit Load:</span>
          <span class="info-value">${unitLoadWPerSqM.toFixed(1)} W/m²</span>
        </div>
      </div>
      ` : ''}
    </div>

    <!-- Load Summary -->
    <div class="section">
      <div class="h2">Load Demand Summary</div>
      <div class="summary-cards">
        <div class="summary-card essential">
          <div class="summary-value" style="color: var(--error-red);">${demandResults.essentialKw.toFixed(1)}</div>
          <div class="summary-label">Essential (kW)</div>
        </div>
        <div class="summary-card non-essential">
          <div class="summary-value" style="color: var(--secondary-blue);">${demandResults.nonEssentialKw.toFixed(1)}</div>
          <div class="summary-label">Non-Essential (kW)</div>
        </div>
        <div class="summary-card lighting">
          <div class="summary-value" style="color: var(--accent-orange);">${demandResults.lightingKw.toFixed(1)}</div>
          <div class="summary-label">Lighting (kW)</div>
        </div>
        <div class="summary-card total">
          <div class="summary-value" style="color: var(--primary-blue);">${demandResults.totalDemand.toFixed(1)}</div>
          <div class="summary-label">Total Demand (kW)</div>
        </div>
      </div>
    </div>

    <!-- Load Schedule -->
    <div class="section">
      <div class="h2">Load Schedule</div>
      <table class="table">
        <thead>
          <tr>
            <th>Load Name</th>
            <th>Type</th>
            <th>Power</th>
            <th>Qty</th>
            <th>Div. Factor</th>
            <th>Total kW</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          ${loads.map(load => {
            const { kw } = calculateLoadPower(load);
            const totalKw = kw * (load.quantity || 1) * (load.diversityFactor || 1);
            const powerDisplay = load.hp ? `${load.hp} HP` : load.kw ? `${load.kw} kW` : 'N/A';
            return `
            <tr>
              <td style="font-weight: 500;">${load.name}</td>
              <td><span class="load-type ${load.type}">${load.type.replace('_', ' ')}</span></td>
              <td style="font-weight: 600;">${powerDisplay}</td>
              <td>${load.quantity || 1}</td>
              <td>${(load.diversityFactor || 1).toFixed(2)}</td>
              <td style="font-weight: 600; color: var(--primary-blue);">${totalKw.toFixed(2)}</td>
              <td class="text-sm">${load.description || '-'}</td>
            </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>

    <!-- Transformer Selection -->
    <div class="section">
      <div class="h2">Transformer Selection & Analysis</div>
      
      <!-- Transformer Highlight -->
      <div class="transformer-highlight">
        <div class="transformer-rating">${transformerResults.result.recommendedTransformer.kva} kVA</div>
        <div class="transformer-subtitle">Recommended Transformer Rating</div>
        <div style="margin-top: 8px;">
          <span class="badge ${utilizationStatus === 'optimal' ? 'badge-success' : utilizationStatus === 'under' ? 'badge-info' : 'badge-warning'}" 
                style="background: rgba(255, 255, 255, 0.2); color: white; border: 1px solid rgba(255, 255, 255, 0.3);">
            ${utilizationStatus.toUpperCase()} UTILIZATION
          </span>
        </div>
      </div>

      <div class="transformer-grid">
        <!-- Specifications -->
        <div class="card-compact">
          <div class="h4">Transformer Specifications</div>
          <div class="spec-grid">
            <div class="spec-item">
              <span class="spec-label">Primary Voltage:</span>
              <span class="spec-value">${primaryVoltage.toLocaleString()} V</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Secondary Voltage:</span>
              <span class="spec-value">${secondaryVoltage} V</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Length:</span>
              <span class="spec-value">${transformerResults.result.recommendedTransformer.length} mm</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Width:</span>
              <span class="spec-value">${transformerResults.result.recommendedTransformer.width} mm</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Height:</span>
              <span class="spec-value">${transformerResults.result.recommendedTransformer.height} mm</span>
            </div>
            <div class="spec-item" style="border-top: 1px solid var(--neutral-200); padding-top: 6px; margin-top: 6px;">
              <span class="spec-label">Utilization:</span>
              <span class="spec-value" style="color: var(--primary-blue); font-weight: 700;">${transformerResults.result.recommendedTransformer.utilization.toFixed(1)}%</span>
            </div>
          </div>
        </div>

        <!-- Load Analysis -->
        <div class="card-compact">
          <div class="h4">Load Analysis</div>
          <div class="spec-item">
            <span class="spec-label">Current Demand:</span>
            <span class="spec-value">${demandResults.totalDemand.toFixed(1)} kW</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">Future Addition (${transformerResults.result.adjustedFuturePercentage}%):</span>
            <span class="spec-value">${transformerResults.result.futureAddition.toFixed(1)} kW</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">Total Required:</span>
            <span class="spec-value">${transformerResults.result.totalRequired.toFixed(1)} kVA</span>
          </div>
          ${transformerResults.largestMotorKva ? `
          <div class="spec-item" style="color: var(--accent-orange);">
            <span class="spec-label">Largest Motor:</span>
            <span class="spec-value">${transformerResults.largestMotorKva.toFixed(1)} kVA</span>
          </div>
          ` : ''}
          <div class="text-xs" style="margin-top: 6px; color: var(--neutral-500); font-style: italic;">
            ${transformerResults.reason}
          </div>
        </div>
      </div>

      <!-- Current Calculations -->
      <div class="current-display">
        <div class="current-card">
          <div class="current-value">${primaryCurrent.toFixed(1)}</div>
          <div class="current-label">Primary Current (A)</div>
          <div class="current-voltage">@ ${primaryVoltage.toLocaleString()}V</div>
        </div>
        <div class="current-card">
          <div class="current-value">${secondaryCurrent.toFixed(1)}</div>
          <div class="current-label">Secondary Current (A)</div>
          <div class="current-voltage">@ ${secondaryVoltage}V</div>
        </div>
      </div>
    </div>

    <!-- Protection Devices -->
    <div class="section">
      <div class="h2">Protection Devices Analysis</div>
      <div class="protection-grid">
        <div class="protection-card">
          <div class="protection-title">Primary Side (${primaryVoltage}V)</div>
          <div class="protection-item">
            <span>Full Load Current:</span>
            <span style="font-weight: 600;">${protectionResults.primaryCurrent} A</span>
          </div>
          ${protectionResults.primaryFaultCurrent ? `
          <div class="protection-item">
            <span>Fault Current:</span>
            <span style="font-weight: 600; color: var(--error-red);">${protectionResults.primaryFaultCurrent} A</span>
          </div>
          ` : ''}
          ${protectionResults.primaryFuse ? `
          <div class="protection-item">
            <span>HRC Fuse:</span>
            <span style="font-weight: 600;">${protectionResults.primaryFuse} A</span>
          </div>
          ` : ''}
          ${protectionResults.primarySwitch ? `
          <div class="protection-item">
            <span>Load Break Switch:</span>
            <span style="font-weight: 600;">${protectionResults.primarySwitch} A</span>
          </div>
          ` : ''}
        </div>
        <div class="protection-card">
          <div class="protection-title">Secondary Side (${secondaryVoltage}V)</div>
          <div class="protection-item">
            <span>Full Load Current:</span>
            <span style="font-weight: 600;">${protectionResults.secondaryCurrent} A</span>
          </div>
          ${protectionResults.secondaryFuse ? `
          <div class="protection-item">
            <span>LT Fuse:</span>
            <span style="font-weight: 600;">${protectionResults.secondaryFuse} A</span>
          </div>
          ` : ''}
          ${protectionResults.secondarySwitch ? `
          <div class="protection-item">
            <span>Load Break Switch:</span>
            <span style="font-weight: 600;">${protectionResults.secondarySwitch} A</span>
          </div>
          ` : ''}
          ${protectionResults.mccb ? `
          <div class="protection-item">
            <span>MCCB:</span>
            <span style="font-weight: 600;">${protectionResults.mccb} A</span>
          </div>
          ` : ''}
          ${protectionResults.acb ? `
          <div class="protection-item">
            <span>ACB:</span>
            <span style="font-weight: 600;">${protectionResults.acb} A</span>
          </div>
          ` : ''}
        </div>
      </div>
      <div class="note">
        <strong>Note:</strong> ${protectionResults.note}
      </div>
    </div>
    <!-- Busbar Selection -->
<div class="section">
  <div class="h2">Busbar Selection Analysis</div>
  <div class="busbar-comparison">
    <div class="busbar-card">
      <div class="busbar-header busbar-copper">Copper Busbar</div>
      <div class="busbar-content">
        <div class="spec-item">
          <span class="spec-label">Secondary Current:</span>
          <span class="spec-value">${secondaryCurrent} A</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Current Density:</span>
          <span class="spec-value">${copperBusbar.currentDensity} A/mm²</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Required Area Calculation:</span>
          <span class="spec-value" style="font-style: italic;">
            Required Area = Secondary Current / Current Density
          </span>
        </div>
        <div class="spec-item">
          <span class="spec-label">=</span>
          <span class="spec-value">${secondaryCurrent} A / ${copperBusbar.currentDensity} A/mm² = ${copperBusbar.requiredArea} mm²</span>
        </div>
        ${copperBusbar.selectedBusbar ? `
        <div class="spec-item">
          <span class="spec-label">Selected Size:</span>
          <span class="spec-value" style="color: var(--primary-blue); font-weight: 700;">${copperBusbar.selectedBusbar.width}×${copperBusbar.selectedBusbar.thickness} mm</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Actual Area:</span>
          <span class="spec-value">${copperBusbar.selectedBusbar.area} mm²</span>
        </div>
        ` : ''}
      </div>
    </div>
    <div class="busbar-card">
      <div class="busbar-header busbar-aluminum">Aluminum Busbar</div>
      <div class="busbar-content">
        <div class="spec-item">
          <span class="spec-label">Secondary Current:</span>
          <span class="spec-value">${secondaryCurrent} A</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Current Density:</span>
          <span class="spec-value">${aluminumBusbar.currentDensity} A/mm²</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Required Area Calculation:</span>
          <span class="spec-value" style="font-style: italic;">
            Required Area = Secondary Current / Current Density
          </span>
        </div>
        <div class="spec-item">
          <span class="spec-label">=</span>
          <span class="spec-value">${secondaryCurrent} A / ${aluminumBusbar.currentDensity} A/mm² = ${aluminumBusbar.requiredArea} mm²</span>
        </div>
        ${aluminumBusbar.selectedBusbar ? `
        <div class="spec-item">
          <span class="spec-label">Selected Size:</span>
          <span class="spec-value" style="color: var(--primary-blue); font-weight: 700;">${aluminumBusbar.selectedBusbar.width}×${aluminumBusbar.selectedBusbar.thickness} mm</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">Actual Area:</span>
          <span class="spec-value">${aluminumBusbar.selectedBusbar.area} mm²</span>
        </div>
        ` : ''}
      </div>
    </div>
  </div>
</div>
    <!-- Neutral Busbar Selection -->
    <div class="section">
      <div class="h2">Neutral Busbar Selection (Rule of Thumb)</div>
      <div class="neutral-grid">
        <div class="neutral-card">
          <div class="neutral-header neutral-industrial">Industrial Balanced (50%)</div>
          <div class="neutral-content">
            <div class="spec-item">
              <span class="spec-label">Neutral Current:</span>
              <span class="spec-value">${neutralBusbarIndustrial.neutralCurrent} A</span>
            </div>
            ${neutralBusbarIndustrial.neutralBusbar.selectedBusbar ? `
            <div class="spec-item">
              <span class="spec-label">Recommended:</span>
              <span class="spec-value" style="color: var(--primary-blue); font-weight: 700;">${neutralBusbarIndustrial.neutralBusbar.selectedBusbar.width}×${neutralBusbarIndustrial.neutralBusbar.selectedBusbar.thickness}mm</span>
            </div>
            ` : ''}
          </div>
        </div>
        <div class="neutral-card">
          <div class="neutral-header neutral-commercial">Mixed Commercial (85%)</div>
          <div class="neutral-content">
            <div class="spec-item">
              <span class="spec-label">Neutral Current:</span>
              <span class="spec-value">${neutralBusbarCommercial.neutralCurrent} A</span>
            </div>
            ${neutralBusbarCommercial.neutralBusbar.selectedBusbar ? `
            <div class="spec-item">
              <span class="spec-label">Recommended:</span>
              <span class="spec-value" style="color: var(--primary-blue); font-weight: 700;">${neutralBusbarCommercial.neutralBusbar.selectedBusbar.width}×${neutralBusbarCommercial.neutralBusbar.selectedBusbar.thickness}mm</span>
            </div>
            ` : ''}
          </div>
        </div>
        <div class="neutral-card">
          <div class="neutral-header neutral-datacenter">Data Center (125%)</div>
          <div class="neutral-content">
            <div class="spec-item">
              <span class="spec-label">Neutral Current:</span>
              <span class="spec-value">${neutralBusbarDataCenter.neutralCurrent} A</span>
            </div>
            ${neutralBusbarDataCenter.neutralBusbar.selectedBusbar ? `
            <div class="spec-item">
              <span class="spec-label">Recommended:</span>
              <span class="spec-value" style="color: var(--primary-blue); font-weight: 700;">${neutralBusbarDataCenter.neutralBusbar.selectedBusbar.width}×${neutralBusbarDataCenter.neutralBusbar.selectedBusbar.thickness}mm</span>
            </div>
            ` : ''}
          </div>
        </div>
      </div>
    </div>

    <!-- Transformer Earthing -->
    <div class="section">
      <div class="h2">Transformer Earthing Calculation</div>
      <div class="earthing-grid">
        <div class="earthing-params">
          <div class="earthing-title">Primary Side Parameters</div>
          <div class="spec-item">
            <span class="spec-label">Short Circuit Current:</span>
            <span class="spec-value">${earthingCalc.shortCircuitKA.toFixed(2)} kA</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">Fault Clearing Time:</span>
            <span class="spec-value">${earthingCalc.faultClearingTimeSec} second</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">Material:</span>
            <span class="spec-value" style="text-transform: capitalize;">${earthingCalc.material}</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">K Value (IS 3043):</span>
            <span class="spec-value">${earthingCalc.kValue}</span>
          </div>
        </div>
        <div class="earthing-results">
          <div class="earthing-title">Primary Side Requirements</div>
          <div class="spec-item">
            <span class="spec-label">Calculated Area:</span>
            <span class="spec-value">${earthingCalc.area_mm2} mm²</span>
          </div>
          <div class="earthing-highlight">
            <div class="earthing-size">${earthingCalc.recommendedSize}</div>
            <div class="text-xs" style="color: var(--neutral-600);">Recommended Standard Size</div>
          </div>
          <div class="text-xs" style="color: #166534; background: rgba(34, 197, 94, 0.1); padding: 4px; border-radius: 3px;">
            <strong>Note:</strong> Calculation based on IS 3043 for primary side fault current.
          </div>
        </div>
      </div>
    </div>

    <!-- Transformer Neutral Earthing -->
    <div class="section">
      <div class="h2">Transformer Neutral Earthing Calculation</div>
      <div class="earthing-grid">
        <div class="earthing-params">
          <div class="earthing-title">Neutral Side Parameters</div>
          <div class="spec-item">
            <span class="spec-label">Short Circuit Current:</span>
            <span class="spec-value">${neturalEarthingCalc.shortCircuitKA.toFixed(2)} kA</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">Fault Clearing Time:</span>
            <span class="spec-value">${neturalEarthingCalc.faultClearingTimeSec} second</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">Material:</span>
            <span class="spec-value" style="text-transform: capitalize;">${neturalEarthingCalc.material}</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">K Value (IS 3043):</span>
            <span class="spec-value">${neturalEarthingCalc.kValue}</span>
          </div>
        </div>
        <div class="earthing-results">
          <div class="earthing-title">Neutral Side Requirements</div>
          <div class="spec-item">
            <span class="spec-label">Calculated Area:</span>
            <span class="spec-value">${neturalEarthingCalc.area_mm2} mm²</span>
          </div>
          <div class="earthing-highlight">
            <div class="earthing-size">${neturalEarthingCalc.recommendedSize}</div>
            <div class="text-xs" style="color: var(--neutral-600);">Recommended Standard Size</div>
          </div>
          <div class="text-xs" style="color: #166534; background: rgba(34, 197, 94, 0.1); padding: 4px; border-radius: 3px;">
            <strong>Note:</strong> Calculation based on IS 3043 for secondary side fault current.
          </div>
        </div>
      </div>
    </div>

    <!-- Calculation Parameters -->
    <div class="section">
      <div class="h2">Calculation Parameters & Standards</div>
      <div class="card">
        <div class="grid grid-3 mb-3">
          <div class="text-center">
            <div style="font-size: 16px; font-weight: 700; color: var(--primary-blue);">0.97</div>
            <div class="text-sm" style="color: var(--neutral-600);">Power Factor</div>
          </div>
          <div class="text-center">
            <div style="font-size: 16px; font-weight: 700; color: var(--primary-blue);">0.746</div>
            <div class="text-sm" style="color: var(--neutral-600);">HP to kW Conversion</div>
          </div>
          <div class="text-center">
            <div style="font-size: 16px; font-weight: 700; color: var(--primary-blue);">${futureAdditionPercentage}%</div>
            <div class="text-sm" style="color: var(--neutral-600);">Future Addition</div>
          </div>
        </div>
        
        <div class="compliance-note">
          <div class="compliance-title">Indian Standards Compliance</div>
          <ul class="compliance-list">
            <li>Calculations comply with IS 732 (Code of Practice for Electrical Wiring Installations)</li>
            <li>Transformer specifications as per IS 1180 (Distribution Transformers)</li>
            <li>Power factor of 0.97 considered as per typical Indian industrial loads</li>
            <li>Safety factor of 1 applied as per Indian Electricity Rules</li>
            <li>Diversity factors automatically calculated based on load types and quantities</li>
            <li>Essential loads maintain 100% diversity factor for reliability</li>
            <li>Non-essential and lighting loads use optimized diversity factors</li>
            <li>Transformer selection considers larger of demand calculation or largest motor × 2.5</li>
            <li>Current calculations based on 3-phase power systems (11kV/433V, 22kV/433V, 33kV/433V)</li>
            <li>Unit loads recommended: Office 40-50, Commercial 50-70, Industrial 60-100 W/sq.m</li>
          </ul>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div class="footer">
      <div style="margin-bottom: 3px;">
        <strong>Professional Electrical Load Calculation Report</strong>
      </div>
      <div>
        Report generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}
      </div>
      <div style="margin-top: 3px;">
        All calculations comply with applicable Indian electrical codes and standards
      </div>
    </div>
  </div>
</body>
</html>`;

  return html;
}
export async function downloadPDFReport(data: ReportData): Promise<void> {
  try {
    const startTime = performance.now();
    console.log('Starting PDF generation...');

    const htmlContent = generatePDFReport(data);
    console.log('Generated HTML content length:', htmlContent.length);
    console.log('HTML snippet:', htmlContent.slice(0, 300));

    const options = {
      margin: [10, 10, 10, 10], // mm
      filename: `electrical-load-report-${data.project.name?.replace(/[^a-zA-Z0-9]/g, '-') || 'untitled'}-${new Date().toISOString().split('T')[0]}.pdf`,
      image: { 
        type: 'png', 
        quality: 1 
      },
      html2canvas: { 
        scale: 2,
        useCORS: true,
        letterRendering: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        logging: true, // enable canvas internal logs
      },
      jsPDF: { 
        unit: 'mm', 
        format: 'a4', 
        orientation: 'portrait',
        compress: false
      },
      pagebreak: {
        mode: ['avoid-all', 'css', 'legacy']
      }
    };

    console.log('Creating temporary DOM element for PDF generation...');
    const tempElement = document.createElement('div');
    tempElement.innerHTML = htmlContent;

    
    console.log('Temporary element appended to DOM.');
    console.log('Temp element innerHTML length:', tempElement.innerHTML.length);
    const tempElementStyle = getComputedStyle(tempElement);
    console.log('Temp element computed styles:', {
      width: tempElementStyle.width,
      height: tempElementStyle.height,
      display: tempElementStyle.display,
      visibility: tempElementStyle.visibility,
      opacity: tempElementStyle.opacity,
    });

    console.log('Waiting 1000ms to allow fonts and images to load...');
    await new Promise(resolve => setTimeout(resolve, 1000));

    try {
      console.log('Starting html2pdf generation...');
      await html2pdf()
        .from(tempElement)
        .set(options)
        .save();
      console.log('html2pdf generation succeeded');
    } catch (pdfError) {
      console.error('Error during html2pdf generation:', pdfError);
      throw pdfError; // propagate for outer catch
    }

    console.log('Cleaning up temporary DOM element...');
    document.body.removeChild(tempElement);

    console.log(`PDF report generated successfully in ${(performance.now() - startTime).toFixed(0)} ms`);
  } catch (error) {
    console.error('Error generating PDF report:', error);
    throw new Error('Failed to generate PDF report. Please check your data and try again.');
  }
}

// Alternative function for preview (HTML only)
export function previewHTMLReport(data: ReportData): void {
  try {
    const htmlContent = generatePDFReport(data);
    
    // Open in new window for preview
    const newWindow = window.open('', '_blank');
    if (newWindow) {
      newWindow.document.write(htmlContent);
      newWindow.document.close();
    } else {
      throw new Error('Unable to open preview window. Please check your browser settings.');
    }
  } catch (error) {
    console.error('Error generating HTML preview:', error);
    throw new Error('Failed to generate report preview. Please check your data and try again.');
  }
}

// Utility function to validate report data
export function validateReportData(data: ReportData): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!data.project?.name) {
    errors.push('Project name is required');
  }

  if (!data.loads || data.loads.length === 0) {
    errors.push('At least one load is required');
  }

  if (!data.primaryVoltage || data.primaryVoltage <= 0) {
    errors.push('Valid primary voltage is required');
  }

  if (!data.secondaryVoltage || data.secondaryVoltage <= 0) {
    errors.push('Valid secondary voltage is required');
  }

  if (!data.faultLevelKVA || data.faultLevelKVA <= 0) {
    errors.push('Valid fault level is required');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}