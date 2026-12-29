'use client';
import { Check, Info } from '@/components/mosh/icons';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/mosh/tooltip';
import { getPlanFeatureTooltip } from '@/config/plan-marketing-copy';
export function PlanFeatureItem({ feature, checkClass }: { feature: string; checkClass: string }) {
  const tooltip = getPlanFeatureTooltip(feature);
  return (
    <li className="flex items-start gap-2.5">
      <span className={`mt-[3px] grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full ${checkClass}`}>
        <Check className="h-2 w-2" />
      </span>
      {tooltip ? (
        <span className="inline-flex items-center gap-1.5">
          {feature}
          <TooltipProvider delayDuration={120}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={`${feature} - more info`}
                  className="mosh-focus inline-grid h-3.5 w-3.5 place-items-center rounded-full text-mosh-faint transition-colors hover:text-mosh-fg"
                >
                  <Info className="h-3 w-3" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top">{tooltip}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </span>
      ) : (
        <span>{feature}</span>
      )}
    </li>
  );
}
