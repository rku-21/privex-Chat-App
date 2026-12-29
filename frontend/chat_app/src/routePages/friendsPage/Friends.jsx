import React, { useEffect, useCallback, useRef } from "react";
import { UserRoundMinus, UsersRound } from "lucide-react";
import toast from "react-hot-toast";
import BottomNavbar from "../../components/bottomNav/BottomNavbar";
import { Navbar } from "../../components/navbar/Navbar";
import { useFriendStore } from "../../store/useFriend.Store";
import { useQueryPagination } from "../../store/useQueryPagination";

export const Friends = () => {
  const { removeFriend } = useFriendStore();
  const { getFriends, friends, friendsPagination, loadMoreFriends } = useQueryPagination();
  const observerRef = useRef(null);

  const lastFriendRef = useCallback((node) => {
    if (friendsPagination.isLoading) return;
    observerRef.current?.disconnect();
    observerRef.current = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && friendsPagination.hasMore) {
        loadMoreFriends();
      }
    });
    if (node) observerRef.current.observe(node);
  }, [friendsPagination.isLoading, friendsPagination.hasMore, loadMoreFriends]);

  useEffect(() => {
    getFriends(true);
  }, [getFriends]);

  useEffect(() => () => observerRef.current?.disconnect(), []);

  const handleRemoving = async (id) => {
    try {
      await removeFriend(id);
      await getFriends(true);
    } catch (error) {
      toast.error(error?.response?.data?.message || error?.message || "Could not remove friend");
    }
  };

  return (
    <div className="friends-page">
      <Navbar />

      <main className="friends-content">
        <header className="friends-heading">
          <div>
            <p className="friends-kicker">YOUR CIRCLE</p>
            <h1 className="friends-title">Friends</h1>
            <p className="friends-subtitle">The people you’ve connected with on Privex.</p>
          </div>
          <div className="friends-count">
            <UsersRound size={18} />
            <span>{friends.length} {friends.length === 1 ? "friend" : "friends"}</span>
          </div>
        </header>

        {!friendsPagination.isLoading && friends.length === 0 ? (
          <section className="friends-empty">
            <div className="friends-empty-icon"><UsersRound size={30} /></div>
            <h2 className="text-xl font-semibold text-text">Your circle starts here</h2>
            <p className="mt-2 text-sm text-muted">Find people and send a friend request to connect.</p>
          </section>
        ) : (
          <div className="friends-list">
            {friends.map((user, index) => (
              <article
                key={user._id}
                ref={index === friends.length - 1 ? lastFriendRef : null}
                className="friends-row"
              >
                <div className="friends-row-profile">
                  <img
                    src={user.profilePicture || "/avatar.png"}
                    alt={user.fullname}
                    className="friends-avatar"
                  />
                  <div className="friends-user-info">
                    <h2 className="truncate text-base font-semibold text-text">{user.fullname}</h2>
                    <p className="mt-1 truncate text-sm text-muted">
                      @{user.username || user.fullname?.toLowerCase().replace(/\s+/g, "") || "user"}
                    </p>
                  </div>
                </div>
                <div className="friends-actions">
                  <span className="friends-status">
                    <UsersRound size={15} /> Friends
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoving(user._id)}
                    className="friends-secondary-button"
                    aria-label={`Remove ${user.fullname} from friends`}
                    title="Remove friend"
                  >
                    <UserRoundMinus size={16} />
                    <span className="friends-remove-label">Remove</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {friendsPagination.isLoading && (
          <div className="friends-loading">
            <span className="friends-spinner" />
            <p>Loading friends...</p>
          </div>
        )}
      </main>

      <BottomNavbar />
    </div>
  );
};
