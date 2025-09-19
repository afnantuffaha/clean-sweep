//@ts-nocheck
"use client"
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Button } from './ui/button'
import { Menu, Coins, Leaf, Search, Bell, User, ChevronDown, LogIn, LogOut, Users} from "lucide-react"
import  { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu'
import {Badge} from './ui/badge'
import { Web3Auth } from '@web3auth/modal'
import { CHAIN_NAMESPACES, IProvider } from '@web3auth/base'
import { OpenloginAdapter } from '@web3auth/openlogin-adapter'
import { createUser, getUnreadNotifications, getUserBalance, getUserByEmail, markNotificationAsRead } from '@/utils/db/actions'
import { db } from '@/utils/db/dbConfig'
import {useMediaQuery} from '@/hooks/useMediaQuery'

const clientId = process.env.WEB3_AUTH_CLIENT_ID

const chainConfig = {
    chainNamespace: CHAIN_NAMESPACES.EIP155,
    chainId: "0x5aff", // Sapphire Devnet chainId in hex (23295 decimal)
    rpcTarget: "https://sapphire-devnet.oasis.dev",
    displayName: "Oasis Sapphire Devnet",
    blockExplorerUrl: "https://explorer.oasis.io/mainnet/sapphire",
    ticker: "ROSE",
    tickerName: "Oasis ROSE",
    logo: "https://docs.oasis.io/img/oasis-logo.svg",
}

const web3Auth = new Web3Auth({
    clientId,
    web3AuthNetwork: "sapphire_devnet",
    chainConfig,
    adapterSettings: {
        openlogin: {
            // Add OpenLogin options here if needed
        }
    }
});

interface HeaderProps {
    onMenuClick: () => void;
    totalEarnings: number;
}

interface NotificationItem {
    id: number;
    message: string;
    type: string;
    isRead: boolean;
    createdAt: string;
}

export default function Header({ onMenuClick, totalEarnings }: HeaderProps) {
    const [provider, setProvider] = useState<IProvider | null>(null)
    const [loggedIn, setLoggedIn] = useState(false)
    const [isLoading, setLoading] = useState(true)
    const [userInfo, setUserInfo] = useState<any>(null)
    const pathname = usePathname()
    const [notifications, setNotifications] = useState<NotificationItem[]>([])
    const [balance, setBalance] = useState(0)
    const isMobile = useMediaQuery("(max-width: 760px)");

    useEffect(()=>{
        const init = async () => {
            try {
                await web3Auth.init();
                setProvider(web3Auth.provider);

                if (web3Auth.connected) {
                    setLoggedIn(true)
                    const user = await web3Auth.getUserInfo();
                    setUserInfo(user)

                    if (user.email) {
                        localStorage.setItem('userEmail', user.email)
                        try {
                            await createUser(user.email, user.name || 'Anonymous user')
                        } catch (error) {
                            console.error('Error initializing web3auth', error)
                        }
                    }
                }
            } catch(error) {
                console.error('Error initializing web3auth', error)
            } finally {
                setLoading(false)
            }
        }
        init()
    }, []);

    // Fetch notifications immediately on component mount
    useEffect(() => {
        const email = localStorage.getItem('userEmail');
        if (email) {
            const fetchInitialNotifications = async () => {
                try {
                    const user = await getUserByEmail(email);
                    if (user) {
                        const unreadNotifications = await getUnreadNotifications(user.id);
                        if (unreadNotifications && Array.isArray(unreadNotifications)) {
                            setNotifications(unreadNotifications);
                        }
                    }
                } catch (error) {
                    console.error('Error in initial notification fetch:', error);
                }
            };
            fetchInitialNotifications();
        }
    }, []);

    // Fetch notifications when userInfo is available
    useEffect(() => {
        const fetchNotifications = async () => {
            const email = userInfo?.email || localStorage.getItem('userEmail');
            
            if (email) {
                try {
                    const user = await getUserByEmail(email);
                    if (user) {
                        const unreadNotifications = await getUnreadNotifications(user.id);
                        
                        if (unreadNotifications && Array.isArray(unreadNotifications)) {
                            setNotifications(unreadNotifications);
                        } else {
                            setNotifications([]);
                        }
                    }
                } catch (error) {
                    console.error('Error fetching notifications:', error);
                    setNotifications([]);
                }
            }
        };
        
        const email = userInfo?.email || localStorage.getItem('userEmail');
        if (email) {
            fetchNotifications();
        }

        const notificationInterval = setInterval(() => {
            const email = userInfo?.email || localStorage.getItem('userEmail');
            if (email) {
                fetchNotifications();
            }
        }, 30000);
        
        return () => clearInterval(notificationInterval);
    }, [userInfo]);
    
    useEffect(() => {
        const fetchUserBalance = async () => {
            const email = userInfo?.email || localStorage.getItem('userEmail');
            if (email) {
                try {
                    const user = await getUserByEmail(email);
                    if (user) {
                        const userBalance = await getUserBalance(user.id);
                        setBalance(userBalance || 0);
                    }
                } catch (error) {
                    console.error('Error fetching user balance:', error);
                    setBalance(0);
                }
            }
        }

        const email = userInfo?.email || localStorage.getItem('userEmail');
        if (email) {
            fetchUserBalance();
        }

        const handleBalanceUpdate = (event: CustomEvent) => {
            setBalance(event.detail);
        }

        window.addEventListener('balanceUpdate', handleBalanceUpdate as EventListener);

        return () => {
            window.removeEventListener('balanceUpdate', handleBalanceUpdate as EventListener);
        }
    }, [userInfo])

    const login = async () => {
        if (!web3Auth) {
            console.error('Web3Auth is not initialized')
            return;
        }
        try {
            const web3authProvider = await web3Auth.connect();
            setProvider(web3authProvider);
            setLoggedIn(true)
            const user = await web3Auth.getUserInfo();
            setUserInfo(user)
            if (user.email) {
                localStorage.setItem('userEmail', user.email)
                try {
                    await createUser(user.email, user.name || 'Anonymous User')
                }
                catch (error) {
                    console.error('Error creating user', error)
                }
            }
        } catch (error) {
            console.error('Error logging in', error)
        }
    }

    const logout = async () => {
        if (!web3Auth) {
            console.log('Web3Auth is not initialized')
            return;
        }
        try {
            await web3Auth.logout();
            setProvider(null)
            setLoggedIn(false)
            setUserInfo(null)
            setNotifications([])
            setBalance(0)
            localStorage.removeItem('userEmail')
        }
        catch (error) {
            console.error('Error logging out', error)
        }
    };

    const getUserInfo = async () => {
        if (web3Auth.connected) {
            const user = await web3Auth.getUserInfo()
            setUserInfo(user);
            if (user.email) {
                localStorage.setItem('userEmail', user.email)
                try {
                    await createUser(user.email, user.name || "Anonymous User");
                } catch (error) {
                    console.error("Error creating user", error);
                }
            }
        }
    };

    const handleNotificationClick = async (notificationId: number) => {
        try {
            await markNotificationAsRead(notificationId);
            setNotifications(prev => prev.filter(n => n.id !== notificationId));
        } catch (error) {
            console.error('Error marking notification as read:', error);
        }
    };

    if (isLoading) {
        return <div>Loading web3 auth...</div>
    }

    return (
        <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
            <div className="flex items-center justify-between px-4 py-2">
                <div className="flex items-center">
                    <Button variant='ghost' size='icon' className="mr-2 md:mr-4" onClick={onMenuClick}>
                        <Menu className="h-6 w-6 text-gray-800" />
                    </Button>
                    <Link href="/" className="flex items-center">
                        <Leaf className="h-6 w-6 md:h-8 md:w-8 text-green-500 mr-1 md:mr-2"/>
                        <span className='font-bold text-base md:text-lg text-gray-800'> CleanSweep</span>
                    </Link>
                </div>
                {!isMobile && (
                    <div className="flex-2 max-w-xl mx-4">
                        <div className="relative">
                            <input type="text" placeholder="search..." className="w-full py-2 pl-4 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-green-500"/>
                            <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400"/>
                        </div>
                    </div>
                )}
                <div className="flex items-center">
                    {isMobile && (
                        <Button variant="ghost" size="icon" className="mr-2">
                            <Search className="h-5 w-5" />
                        </Button>
                    )}

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="mr-2 relative">
                                <Bell className="h-5 w-5 text-gray-800" />
                                {notifications.length > 0 && (
                                    <Badge className='absolute -top-1 -right-1 px-1 min-w-[1.2rem] h-5'>
                                        {notifications.length}
                                    </Badge>
                                )}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-64 max-h-96 overflow-y-auto">
                            {notifications.length > 0 ? (
                                notifications.map((notification: NotificationItem) => (
                                    <DropdownMenuItem
                                        key={notification.id}
                                        onClick={() => handleNotificationClick(notification.id)}
                                        className="cursor-pointer hover:bg-gray-50 p-3 border-b border-gray-100 last:border-b-0"
                                    >
                                        <div className="flex flex-col w-full">
                                            <span className="font-medium text-sm capitalize">{notification.type}</span>
                                            <span className="text-xs text-gray-500 mt-1">{notification.message}</span>
                                            <span className="text-xs text-gray-400 mt-1">
                                                {new Date(notification.createdAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                    </DropdownMenuItem>
                                ))
                            ) : (
                                <DropdownMenuItem className="text-center text-gray-500 py-4">
                                    No new notifications
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <div className="mr-2 md:mr-4 flex items-center bg-gray-100 rounded-full px-2 md:px-3 py-1 ">
                        <Coins className="h-4 w-4 md:h-5 md:w-5 mr-1 text-green-500" />
                        <span className="font-semibold text-sm md:text-base text-gray-800">
                            {balance.toFixed(2)}
                        </span>
                    </div>
                    {!loggedIn ? (
                        <Button 
                            onClick={login} 
                            className="bg-green-600 hover:bg-green-700 text-white text-sm md:text-base"
                            disabled={isLoading}
                        >
                            Login
                            <LogIn className='ml-1 md:ml-2 h-4 w-4 md:h-5 md:w-5' />
                        </Button>
                    ) : (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="items-center flex">
                                    <User className="h-5 w-5 mr-1"/>
                                    <ChevronDown className="h-4 w-4"/>
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={getUserInfo}>
                                    {userInfo ? userInfo.name : 'Profile'}
                                </DropdownMenuItem>
                                 <DropdownMenuItem>
                                    <Link href={"/settings"}>Settings</Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={logout}>
                                    Sign Out
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
            </div>
        </header>
    );
}