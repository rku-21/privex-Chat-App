import React, { useEffect } from 'react';
import { Phone, Video, PhoneOff } from 'lucide-react';
import { useCallStore } from '../../store/useCallStore';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';




const IncomingCallNotification = () => {
 
  const callStore = useCallStore();

  const { isReceivingCall, incomingCall, acceptCall, rejectCall } = callStore;
  const navigate = useNavigate();

  
  useEffect(() => {
    
    
   
    const handleCallEnded = () => {
       useCallStore.setState({
        isReceivingCall: false,
        incomingCall: null
      });
    };
    
   
    window.addEventListener('call-ended', handleCallEnded);
    
   
    const interval = setInterval(() => {
      const state = useCallStore.getState();
      if (state.isReceivingCall && Date.now() - window._lastIncomingCallTime > 60000) {
          useCallStore.setState({
          isReceivingCall: false,
          incomingCall: null
        });
      }
    }, 5000);
    
    return () => {
      window.removeEventListener('call-ended', handleCallEnded);
      clearInterval(interval);
    };
  }, []);

  if (!isReceivingCall || !incomingCall) {
    return null;
  }
  
  

  const { from, callType } = incomingCall;
  const callerName = from?.fullname || 'Unknown';

  const handleAccept = async () => {
     await acceptCall();
    navigate('/', { state: { directCall: true, callerId: from?._id, caller: from } });
  };

  const handleReject = () => {
    rejectCall();
    toast.success('Call rejected');
   
  };

  return (
    <div className="incoming-call-card" role="dialog" aria-label="Incoming call">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Link
            to={`/profile/${from?._id}`}
            className="incoming-call-avatar"
            aria-label={`View ${callerName}'s profile`}
          >
            {from?.profilePicture ? (
              <img
                src={from.profilePicture}
                alt={callerName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-lg font-bold text-text">
                {callerName.charAt(0).toUpperCase()}
              </span>
            )}
          </Link>

         
          <div>
            <h3 className="font-semibold text-text">{callerName}</h3>
            <div className="flex items-center text-sm text-muted">
              {callType === 'video' ? (
                <>
                  <Video size={14} className="mr-1" /> Video Call
                </>
              ) : (
                <>
                  <Phone size={14} className="mr-1" /> Audio Call
                </>
              )}
            </div>
          </div>
        </div>

       
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleReject}
            className="call-end-button h-11 w-11"
            aria-label="Reject call"
          >
            <PhoneOff size={19} />
          </button>
          <button
            type="button"
            onClick={handleAccept}
            className="incoming-call-accept h-11 w-11"
            aria-label="Accept call"
          >
            <Phone size={19} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default IncomingCallNotification;

