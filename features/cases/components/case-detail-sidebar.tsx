"use client";

import { ArrowLeftIcon, MessageSquareIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import type { User } from "next-auth";
import useSWR from "swr";
import { SidebarUserNav } from "@/components/sidebar-user-nav";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useCase } from "@/features/cases/hooks/use-case";

interface Chat {
  id: string;
  title: string;
  createdAt: Date;
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export function CaseDetailSidebar({ user }: { user: User | undefined }) {
  const params = useParams();
  const router = useRouter();
  const { setOpenMobile } = useSidebar();
  const caseId = params.id as string;
  const activeChatId = params.chatId as string | undefined;

  const { data: caseItem } = useCase(caseId);
  const { data: chats, mutate } = useSWR<Chat[]>(
    caseId ? `/api/cases/${caseId}/chats` : null,
    fetcher
  );

  // Check if we're in a chat view (has chatId) or case detail view
  const isInChatView = !!activeChatId;
  const backHref = isInChatView ? `/cases/${caseId}` : "/cases";
  const backLabel = isInChatView ? "Powrót do sprawy" : "Powrót do spraw";

  const handleNewChat = async () => {
    try {
      const response = await fetch(`/api/cases/${caseId}/chats`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        throw new Error("Failed to create chat");
      }

      const newChat = await response.json();
      mutate();
      router.push(`/cases/${caseId}/chat/${newChat.id}`);
      setOpenMobile(false);
    } catch (error) {
      console.error("Error creating chat:", error);
    }
  };

  return (
    <Sidebar className="h-screen border-r" collapsible="none">
      <SidebarHeader>
        <SidebarMenu>
          <div className="flex flex-col gap-2">
            <Link
              href={backHref}
              onClick={() => {
                setOpenMobile(false);
              }}
            >
              <Button className="w-full justify-start gap-2" variant="ghost">
                <ArrowLeftIcon className="h-4 w-4" />
                <span className="font-medium">{backLabel}</span>
              </Button>
            </Link>

            {caseItem && (
              <div className="px-2 py-1">
                <div className="text-muted-foreground text-xs">Sprawa</div>
                <div className="font-semibold text-sm">
                  {caseItem.caseNumber}
                </div>
                {caseItem.title && (
                  <div className="truncate text-muted-foreground text-xs">
                    {caseItem.title}
                  </div>
                )}
              </div>
            )}
          </div>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <div className="flex items-center justify-between px-2">
            <SidebarGroupLabel>Czaty do sprawy</SidebarGroupLabel>
            {user && (
              <Button
                className="h-6 w-6"
                onClick={handleNewChat}
                size="icon"
                variant="ghost"
              >
                <PlusIcon className="h-4 w-4" />
              </Button>
            )}
          </div>
          <SidebarGroupContent>
            <SidebarMenu>
              {!chats || chats.length === 0 ? (
                <div className="px-2 py-4 text-center text-muted-foreground text-sm">
                  Brak czatów dla tej sprawy
                </div>
              ) : (
                chats.map((chat) => (
                  <SidebarMenuItem key={chat.id}>
                    <SidebarMenuButton
                      asChild
                      isActive={chat.id === activeChatId}
                    >
                      <Link
                        href={`/cases/${caseId}/chat/${chat.id}`}
                        onClick={() => {
                          setOpenMobile(false);
                        }}
                      >
                        <MessageSquareIcon className="h-4 w-4" />
                        <span className="truncate">{chat.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>{user && <SidebarUserNav user={user} />}</SidebarFooter>
    </Sidebar>
  );
}
