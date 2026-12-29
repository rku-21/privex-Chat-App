import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Edit, Settings, Mail, Calendar, ArrowLeft, Search, X } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import BottomNavbar from "../components/bottomNav/BottomNavbar";
import toast from "react-hot-toast";

export const Profile = () => {
  const navigate = useNavigate();
  const { authUser, isUpdateingProfileUP, updateProfile } = useAuthStore();
  const [showEditModal, setShowEditModal] = useState(false);
  const [showCoverModal, setShowCoverModal] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  

  const [editedAbout, setEditedAbout] = useState(authUser?.about || "I am on Privex");
  const [editedName, setEditedName] = useState(authUser?.fullname || "");
  const [editedEmail, setEditedEmail] = useState(authUser?.email || "");

  const handleProfileImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = async () => {
      const base64Image = reader.result;
      await updateProfile({ profilePicture: base64Image });
      toast.success("Profile picture updated!");
    };
  };

  const handleCoverPhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = async () => {
      const base64Image = reader.result;
      await updateProfile({ coverPhoto: base64Image });
      toast.success("Cover photo updated!");
    };
  };

  const handleSaveProfile = async () => {
    try {
      const updates = {};
      
     
      if (editedAbout !== (authUser?.about || "I am on Privex")) {
        updates.about = editedAbout;
      }
      if (editedName !== authUser?.fullname) {
        updates.fullname = editedName;
      }
      if (editedEmail !== (authUser?.email || "")) {
        updates.email = editedEmail;
      }
      
      if (Object.keys(updates).length === 0) {
        toast.info("No changes to save");
        return;
      }
      
      await updateProfile(updates);
      setShowEditModal(false);
      toast.success("Profile updated successfully!");
    } catch (error) {
      const errorMessage = error.response?.data?.message || "Failed to update profile";
      toast.error(errorMessage);
    }
  };
  const handleSettingsClick = () => {
    navigate("/settings");
  }

  return (
    <div className="profile-page">

      
      <div className="pb-20">
       
        <div className="profile-cover">
          <img 
            src={authUser?.coverPhoto || "/default-cover.jpg"} 
            alt="Cover" 
            className="w-full h-48 md:h-64 object-cover"
          />
          
        
          <button
            onClick={() => navigate(-1)}
            className="profile-action-button profile-action-button--cover absolute left-4 top-4"
            aria-label="Go back"
          >
            <ArrowLeft size={24} />
          </button>
          
         
          <div className="absolute bottom-4 right-4">
            <input
              id="cover-upload"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleCoverPhotoUpload}
              disabled={isUpdateingProfileUP}
            />
            <label 
              htmlFor="cover-upload"
              className="profile-action-button profile-action-button--cover cursor-pointer"
            >
              <Camera size={18} />
              <span className="text-sm font-medium">
                {isUpdateingProfileUP ? "Uploading..." : "Edit Cover"}
              </span>
            </label>
          </div>
          
       
          <button
            onClick={() => setShowCoverModal(true)}
            className="profile-action-button profile-action-button--cover absolute bottom-4 left-4"
          >
            <Search size={18} />
            <span className="text-sm font-medium">
              View
            </span>
          </button>
        </div>

       
        <div className="border-b border-border bg-surface">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative -mt-16 pb-6">
              <div className="flex flex-col sm:flex-row items-center sm:items-end gap-4">
             
                <div className="relative group w-32 h-32">
                  <img 
                    src={authUser?.profilePicture || "/avatar.png"} 
                    alt={authUser?.fullname}
                    className="h-full w-full cursor-pointer rounded-full border-4 border-surface object-cover shadow-lg"
                    onClick={() => setShowAvatarModal(true)}
                  />
                  <input
                    id="avatar-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleProfileImageUpload}
                    disabled={isUpdateingProfileUP}
                  />
                  <label 
                    htmlFor="avatar-upload"
                    className="profile-action-button profile-action-button--primary absolute bottom-0 right-0 h-11 w-11 cursor-pointer rounded-full p-0"
                  >
                    <Camera size={18} />
                  </label>
                </div>

             
                <div className="flex-1 text-center sm:text-left sm:ml-4 mt-4 sm:mt-0">
                  <h1 className="text-2xl font-bold text-text">
                    {authUser?.fullname}
                  </h1>
                  <p className="text-muted">
                    @{authUser?.fullname?.toLowerCase().replace(/\s+/g, '')}
                  </p>
                  <p className="mt-1 text-sm text-emerald-500">Online</p>
                </div>

              
                <div className="flex gap-2 mt-4 sm:mt-0">
                  <button 
                    onClick={() => {
                      setEditedAbout(authUser?.about || "I am on Privex");
                      setEditedName(authUser?.fullname || "");
                      setEditedEmail(authUser?.email || "");
                      setShowEditModal(true);
                    }}
                    className="profile-action-button profile-action-button--primary"
                  >
                    <Edit size={18} />
                    Edit Profile
                  </button>
                  <button onClick={handleSettingsClick} className="profile-action-button h-11 w-11 p-0" aria-label="Open settings">
                    <Settings size={19} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

       
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="profile-panel p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-text">
                About
              </h2>
              <button 
                onClick={() => {
                  setEditedAbout(authUser?.about || "I am on Privex");
                  setEditedName(authUser?.fullname || "");
                  setEditedEmail(authUser?.email || "");
                  setShowEditModal(true);
                }}
                className="text-accent transition-colors hover:opacity-75"
              >
                <Edit size={16} />
              </button>
            </div>
            <p className="mb-6 text-text">
              {authUser?.about || "I am on Privex"}
            </p>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3 text-muted">
                <Mail className="w-4 h-4 mt-0.5" />
                <span>{authUser?.email}</span>
              </div>
              <div className="flex items-start gap-3 text-muted">
                <Calendar className="w-4 h-4 mt-0.5" />
                <span>Joined {authUser?.createdAt?.split("T")[0]}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

     
      <div className="fixed bottom-0 w-full z-40">
        <BottomNavbar />
      </div>

     
      {showEditModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="profile-dialog p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold text-text">
                Edit Profile
              </h3>
              <button 
                onClick={() => setShowEditModal(false)}
                className="grid h-9 w-9 place-items-center rounded-xl text-muted transition-colors hover:bg-hover-surface hover:text-text"
                aria-label="Close edit profile"
              >
                <X size={20} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-text">
                  Full Name
                </label>
                <input 
                  type="text"
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  maxLength={50}
                  className="profile-input"
                  placeholder="Enter your full name"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-text">
                  Email
                </label>
                <input 
                  type="email"
                  value={editedEmail}
                  onChange={(e) => setEditedEmail(e.target.value)}
                  className="profile-input"
                  placeholder="Enter your email"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-text">
                  About
                </label>
                <textarea 
                  value={editedAbout}
                  onChange={(e) => setEditedAbout(e.target.value)}
                  rows={4}
                  maxLength={500}
                  className="profile-input"
                  placeholder="Tell us about yourself..."
                />
                <p className="mt-1 text-xs text-muted">
                  {editedAbout.length}/500 characters
                </p>
              </div>
              <div className="flex gap-3 pt-4">
                <button 
                  onClick={() => setShowEditModal(false)}
                  className="profile-action-button flex-1"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSaveProfile}
                  disabled={isUpdateingProfileUP}
                  className="profile-action-button profile-action-button--primary flex-1 disabled:opacity-50"
                >
                  {isUpdateingProfileUP ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      
      {showAvatarModal && (
        <div
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 cursor-zoom-out"
          onClick={() => setShowAvatarModal(false)}
        >
          <img
            src={authUser?.profilePicture || "/avatar.png"}
            alt="Profile Large"
            className="rounded-xl max-h-[80%] max-w-[80%] object-cover"
          />
        </div>
      )}

     
      {showCoverModal && (
        <div
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 cursor-zoom-out"
          onClick={() => setShowCoverModal(false)}
        >
          <img
            src={authUser?.coverPhoto || "/default-cover.jpg"}
            alt="Cover Large"
            className="rounded-xl max-h-[80%] max-w-[80%] object-cover"
          />
        </div>
      )}
    </div>
  );
};
