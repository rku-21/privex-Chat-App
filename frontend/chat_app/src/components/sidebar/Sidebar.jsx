import React, { useEffect, useState, useRef, useCallback } from "react";
import { Search, Loader2 } from "lucide-react";
import { useChatStore } from "../../store/useChatStore.js";
import { useQueryPagination } from "../../store/useQueryPagination.js";
import { useAuthStore } from "../../store/useAuthStore";
import { SidebarSkeleton } from "../../Skeleton/SidebarSkeleton.jsx";

export const Sidebar = () => {

  const { onlineUsers, authUser,UserStatus} = useAuthStore();
  const {
    selectedUser,
    setselectedUser,
    unreadCounts,
    } = useChatStore();

  const {
     getFriends,
     friends,
     isUsersLoding,
     friendsPagination,
     loadMoreFriends,
    }=useQueryPagination();
  


  const [searchTerm, setSearchTerm] = useState("");
  const scrollContainerRef = useRef(null);
  const observerRef = useRef(null);


  useEffect(() => {
    getFriends(true);
  }, []);


  const lastFriendRef = useCallback(
    (node) => {
      if (friendsPagination.isLoading) return;
      if (observerRef.current) observerRef.current.disconnect();

      observerRef.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && friendsPagination.hasMore) {
          loadMoreFriends();
        }
      });

      if (node) observerRef.current.observe(node);
    },
    [friendsPagination.isLoading, friendsPagination.hasMore, loadMoreFriends]
  );


  let filteredUsers = friends.filter((user) => user._id !== authUser._id);


  filteredUsers = filteredUsers.filter(
    (user) =>
      user.fullname.toLowerCase().includes(searchTerm.toLowerCase())
  );


  filteredUsers = filteredUsers.sort((a, b) => {
    const aOnline = onlineUsers.includes(a._id);
    const bOnline = onlineUsers.includes(b._id);
    if (aOnline === bOnline) return 0;
    return aOnline ? -1 : 1;
  });

  if (isUsersLoding) return <SidebarSkeleton />;

  return (
    <aside
      className={`chat-sidebar ${selectedUser ? "max-[770px]:hidden sidebar-no-small-screen" : "flex"} flex-col h-full w-full`}
    >
      

      <div className="px-4 pb-3 pt-4">
        <label className="chat-search px-3">
          <Search size={19} className="shrink-0" />
          <input
            type="text"
            aria-label="Search conversations"
            placeholder="Search people..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-text outline-none placeholder:text-muted"
          />
        </label>
      </div>


      <div ref={scrollContainerRef} className="chat-contact-list flex-1 overflow-y-auto pb-3">
        {filteredUsers.map((user, index) => {
          const isOnline = onlineUsers.includes(user._id);
          const isActive = selectedUser?._id === user._id;
          const unreadCount = unreadCounts?.[user._id] || 0;
          const isLastItem = index === filteredUsers.length - 1;
          const statusText =
            user.fullname === "Privex Bot"
              ? "Online"
              : UserStatus[user._id] === "typing" && isOnline
                ? "Typing..."
                : isOnline
                  ? "Online"
                  : "Offline";
          const statusColorClass =
            statusText === "Offline" ? "text-muted" : statusText === "Typing..." ? "text-accent" : "text-emerald-500";

          return (
            <button
              type="button"
              key={user._id}
              ref={isLastItem ? lastFriendRef : null}
              onClick={() => setselectedUser(user)}
              className={`chat-contact cursor-pointer ${isActive ? "chat-contact--active" : ""}`}
            >

              <div className="relative shrink-0">
                <img
                  src={user.profilePicture || "avatar.png"}
                  alt=""
                  className="chat-contact-avatar rounded-full object-cover"
                />
                {isOnline && (
                  <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-[3px] border-surface bg-emerald-500 shadow-sm" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <h3 className="truncate text-[15px] font-semibold text-text">{user.fullname}</h3>
                  {unreadCount > 0 && (
                    <span className="grid min-h-6 min-w-6 shrink-0 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-white shadow-sm">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </div>
                <p className={`${statusColorClass} mt-1 truncate text-[13px]`}>
                  {statusText}
                </p>
              </div>
            </button>
          );
        })}

        {filteredUsers.length === 0 && !isUsersLoding && (
          <div className="px-5 py-8 text-center text-sm text-muted">No conversations found</div>
        )}


        {friendsPagination.isLoading && (
          <div className="flex justify-center items-center py-4">
            <Loader2 className="w-5 h-5 animate-spin text-accent" />
          </div>
        )}
      </div>

    </aside>
  );
};

