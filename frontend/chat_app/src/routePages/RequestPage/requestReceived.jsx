import React, { useEffect, useCallback, useRef } from "react";
import { Check, Users, X } from "lucide-react";
import BottomNavbar from "../../components/bottomNav/BottomNavbar";
import { Navbar } from "../../components/navbar/Navbar";
import { useFriendStore } from "../../store/useFriend.Store";
import { useQueryPagination } from "../../store/useQueryPagination";
import toast from "react-hot-toast";

export const RequestReceived = () => {
  const { AcceptsTheRequests, removingFriendRequest } = useFriendStore();
  const {
    getPendingRequests,
    friendRequests,
    getFriends,
    getsendedRequests,
    receivedRequestsPagination,
    loadMoreReceivedRequests,
  } = useQueryPagination();
  const observerRef = useRef(null);
  const requests = friendRequests?.received || [];

  const lastRequestRef = useCallback((node) => {
    if (receivedRequestsPagination.isLoading) return;
    observerRef.current?.disconnect();

    observerRef.current = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && receivedRequestsPagination.hasMore) {
        loadMoreReceivedRequests();
      }
    });

    if (node) observerRef.current.observe(node);
  }, [
    receivedRequestsPagination.isLoading,
    receivedRequestsPagination.hasMore,
    loadMoreReceivedRequests,
  ]);

  useEffect(() => {
    getPendingRequests(true);
  }, [getPendingRequests]);

  useEffect(() => () => observerRef.current?.disconnect(), []);

  const handleAccept = async (id) => {
    try {
      await AcceptsTheRequests(id);
      await getPendingRequests(true);
      await getsendedRequests(true);
      await getFriends(true);
      toast.success("Friend request accepted");
    } catch {
      toast.error("Something went wrong");
    }
  };

  const handleRemove = async (id) => {
    try {
      await removingFriendRequest(id);
      await getPendingRequests(true);
      await getsendedRequests(true);
      await getFriends(true);
      toast.success("Removed from requests");
    } catch (error) {
      toast.error(error?.response?.data?.message || error?.message || "Could not remove request");
    }
  };

  return (
    <div className="requests-page">
      <Navbar />

      <main className="friends-content">
        <header className="friends-heading">
          <div>
            <p className="friends-kicker">YOUR INBOX</p>
            <h1 className="friends-title">Friend requests</h1>
            <p className="friends-subtitle">People who want to connect with you.</p>
          </div>
          <div className="friends-count">
            <Users size={18} />
            <span>{requests.length} {requests.length === 1 ? "request" : "requests"}</span>
          </div>
        </header>

        {requests.length === 0 && !receivedRequestsPagination.isLoading ? (
          <section className="friends-empty">
            <div className="friends-empty-icon"><Users size={30} /></div>
            <h2 className="text-xl font-semibold text-text">No requests right now</h2>
            <p className="mt-2 text-sm text-muted">New friend requests will show up here.</p>
          </section>
        ) : (
          <div className="friends-list">
            {requests.map((user, index) => (
              <article
                key={user._id}
                ref={index === requests.length - 1 ? lastRequestRef : null}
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
                      @{user.username || "username"}
                    </p>
                  </div>
                </div>

                <div className="friends-actions">
                  <button
                    type="button"
                    onClick={() => handleRemove(user._id)}
                    className="friends-secondary-button request-remove-button"
                    aria-label={`Remove request from ${user.fullname}`}
                    title="Remove request"
                  >
                    <X size={16} />
                    <span className="request-remove-label">Remove</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAccept(user._id)}
                    className="request-accept-button"
                  >
                    <Check size={16} />
                    <span>Accept</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {receivedRequestsPagination.isLoading && (
          <div className="friends-loading">
            <span className="friends-spinner" />
            <p>Loading requests...</p>
          </div>
        )}
      </main>

      <BottomNavbar />
    </div>
  );
};
