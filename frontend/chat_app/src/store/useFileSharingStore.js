import {create} from "zustand";
import { useAuthStore } from "./useAuthStore";
import { useChatStore } from "./useChatStore";
import { useCallStore } from "./useCallStore";


export const useFileSharingStore =((set,get)=>({
    peerFileTransferConnection:null,
    dataChannelForFileTransefer:null,

    makeP2PConnection:()=>{

        if(useCallStore.getState().peerConnetion){
            set({peerFileTransferConnection:useCallStore.getState().peerConnetion})
        }
        else {
            const pc=new RTCPeerConnection({
            iceServers:[
            {urls:"stun:stun.l.google.com:19302"}
            ]
            });

                // now create the offer
                const offer=pc.createOffer();

                await pc.setLocalDescription(offer);

                const socket=useAuthStore.getState().socket;
                const friendUserId=useChatStore.getState().selectedUser._id;

                socket.emit( "file-transfer-offer",{
                    to:friendUserId,
                    offer:offer
                })




                pc.onicecandidate=(event)=>{
                    if(event.candidate){
                        socket.emit("file-ice-candidate",{to:friendUserId,candidate:event.candidate});
                    }

                }

                socket.on("file-ice-candidate",async ({from,candidate})=>{
                    await pc.addIceCandidate(candidate);
                })


                pc.onconnectionstatechange=()=>{
                    console.log("Connection State",pc.connectionState);

                }
                set({peerFileTransferConnection:pc});
        }

        const dataChannel=peerFileTransferConnection.createDataChannel("file-transfer",{
            ordered:true,
        })




    },

    handleFileSend: async ()=>{


    }



}))
