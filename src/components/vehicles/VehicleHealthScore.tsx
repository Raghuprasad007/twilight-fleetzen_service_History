import React from 'react';
import { VehicleHealthScore } from '@/types/serviceHistory';
import { getHealthScoreColor, getHealthScoreStatus } from '@/utils/calculateHealthScore';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { Info } from 'lucide-react';

interface VehicleHealthScoreProps {
    score: VehicleHealthScore;
    size?: 'sm' | 'md' | 'lg';
}

const VehicleHealthScoreComponent: React.FC<VehicleHealthScoreProps> = ({
    score,
    size = 'md'
}) => {
    const color = getHealthScoreColor(score.overall);
    const status = getHealthScoreStatus(score.overall);

    // Size configurations
    const sizeConfig = {
        sm: { radius: 30, stroke: 6, fontSize: 'text-lg', width: 80, height: 80 },
        md: { radius: 40, stroke: 8, fontSize: 'text-2xl', width: 100, height: 100 },
        lg: { radius: 50, stroke: 10, fontSize: 'text-3xl', width: 120, height: 120 },
    };

    const { radius, stroke, fontSize, width, height } = sizeConfig[size];

    // SVG circle calculations
    const normalizedRadius = radius - stroke / 2;
    const circumference = normalizedRadius * 2 * Math.PI;
    const strokeDashoffset = circumference - (score.overall / 100) * circumference;

    // Color mappings
    const colorClasses = {
        green: {
            stroke: '#10b981', // green-500
            bg: 'bg-green-50',
            text: 'text-green-700',
            border: 'border-green-300',
        },
        yellow: {
            stroke: '#f59e0b', // amber-500
            bg: 'bg-amber-50',
            text: 'text-amber-700',
            border: 'border-amber-300',
        },
        red: {
            stroke: '#ef4444', // red-500
            bg: 'bg-red-50',
            text: 'text-red-700',
            border: 'border-red-300',
        },
    };

    const currentColor = colorClasses[color];

    return (
        <TooltipProvider>
            <Tooltip delayDuration={100}>
                <TooltipTrigger asChild>
                    <div className="flex flex-col items-center gap-2 cursor-help">
                        {/* Circular Progress Ring */}
                        <div className="relative" style={{ width, height }}>
                            <svg
                                height={height}
                                width={width}
                                className="transform -rotate-90"
                            >
                                {/* Background circle */}
                                <circle
                                    stroke="#e5e7eb"
                                    fill="transparent"
                                    strokeWidth={stroke}
                                    r={normalizedRadius}
                                    cx={width / 2}
                                    cy={height / 2}
                                />
                                {/* Progress circle */}
                                <circle
                                    stroke={currentColor.stroke}
                                    fill="transparent"
                                    strokeWidth={stroke}
                                    strokeDasharray={`${circumference} ${circumference}`}
                                    style={{
                                        strokeDashoffset,
                                        transition: 'stroke-dashoffset 0.5s ease-in-out',
                                    }}
                                    strokeLinecap="round"
                                    r={normalizedRadius}
                                    cx={width / 2}
                                    cy={height / 2}
                                />
                            </svg>
                            {/* Score text in center */}
                            <div className="absolute inset-0 flex items-center justify-center">
                                <span className={`${fontSize} font-bold ${currentColor.text}`}>
                                    {score.overall}
                                </span>
                            </div>
                        </div>

                        {/* Status badge */}
                        <div className={`px-3 py-1 rounded-full text-xs font-semibold ${currentColor.bg} ${currentColor.text} border ${currentColor.border} flex items-center gap-1`}>
                            {status}
                            <Info className="w-3 h-3" />
                        </div>
                    </div>
                </TooltipTrigger>

                <TooltipContent
                    side="bottom"
                    className="w-72 p-4"
                    sideOffset={5}
                >
                    <div className="space-y-3">
                        <div className="border-b pb-2">
                            <h4 className="font-bold text-base">Health Score Breakdown</h4>
                            <p className="text-xs text-muted-foreground mt-1">
                                Overall: {score.overall}/100 - {status}
                            </p>
                        </div>

                        <div className="space-y-2 text-sm">
                            {/* Maintenance Compliance */}
                            <div className="flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                    <span className="text-muted-foreground">Maintenance Compliance</span>
                                </div>
                                <span className="font-semibold">{score.breakdown.maintenanceCompliance}/100</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-1.5">
                                <div
                                    className="bg-blue-500 h-1.5 rounded-full transition-all duration-500"
                                    style={{ width: `${score.breakdown.maintenanceCompliance}%` }}
                                ></div>
                            </div>

                            {/* Service Delays */}
                            <div className="flex justify-between items-center mt-3">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                                    <span className="text-muted-foreground">Service Delays</span>
                                </div>
                                <span className="font-semibold">{score.breakdown.serviceDelays}/100</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-1.5">
                                <div
                                    className="bg-purple-500 h-1.5 rounded-full transition-all duration-500"
                                    style={{ width: `${score.breakdown.serviceDelays}%` }}
                                ></div>
                            </div>

                            {/* Open Issues */}
                            <div className="flex justify-between items-center mt-3">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                                    <span className="text-muted-foreground">Open Issues</span>
                                </div>
                                <span className="font-semibold">{score.breakdown.openIssues}/100</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-1.5">
                                <div
                                    className="bg-orange-500 h-1.5 rounded-full transition-all duration-500"
                                    style={{ width: `${score.breakdown.openIssues}%` }}
                                ></div>
                            </div>

                            {/* Warranty Status */}
                            <div className="flex justify-between items-center mt-3">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-green-500"></div>
                                    <span className="text-muted-foreground">Warranty Coverage</span>
                                </div>
                                <span className="font-semibold">{score.breakdown.warrantyStatus}/100</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-1.5">
                                <div
                                    className="bg-green-500 h-1.5 rounded-full transition-all duration-500"
                                    style={{ width: `${score.breakdown.warrantyStatus}%` }}
                                ></div>
                            </div>
                        </div>

                        <div className="pt-2 border-t text-xs text-muted-foreground">
                            <p>Weights: Maintenance 40%, Delays 25%, Issues 25%, Warranty 10%</p>
                        </div>
                    </div>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
};

export default VehicleHealthScoreComponent;
