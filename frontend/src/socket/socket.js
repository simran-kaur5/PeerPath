import { io } from "socket.io-client";

const SOCKET_URL = "https://peerpath-26mg.onrender.com";

const socket = io(SOCKET_URL,{
    withCredentials: true,
    autoConnect: false
})

export default socket;
