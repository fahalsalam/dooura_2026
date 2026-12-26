import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface TeamAvatarProps {
  member: { id: string; name: string; avatar?: string };
  className?: string;
}

export function TeamAvatar({ member, className = "" }: TeamAvatarProps) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="relative group">
            <Avatar
              className={`h-8 w-8 border-2 border-white transition-transform duration-200 group-hover:scale-125 group-hover:z-10 ${className}`}
            >
              <AvatarImage src={member.avatar} />
              <AvatarFallback className="text-xs">
                {member.name.charAt(0)}
              </AvatarFallback>
            </Avatar>
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <p>{member.name}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

