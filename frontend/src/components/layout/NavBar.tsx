import React, { useState, useContext, useEffect } from "react";
import Link from "next/link";
import { IoIosMenu, IoMdClose } from "react-icons/io";
import { FiltersContext } from "@/context/FiltersContext";
import { useSession } from "@/context/SessionContext";
import { MdDarkMode, MdOutlineLightMode } from "react-icons/md";
import Image from "next/image";
import useLightTheme from "@/hooks/useLightTheme";
import { LuLayoutDashboard } from "react-icons/lu";
import { MdOutlineScoreboard } from "react-icons/md";
import { GrSchedules } from "react-icons/gr";
import { IoInformationCircleOutline } from "react-icons/io5";
import { VscFeedback } from "react-icons/vsc";
import { usePathname } from "next/navigation";
import { signInUrl } from "@/lib/api/auth";
import { useNavbar } from "@/context/NavbarContext";
import { MdOutlineKeyboardArrowLeft } from "react-icons/md";
import { MdOutlineKeyboardArrowRight } from "react-icons/md";
import { MdOutlineLeaderboard } from "react-icons/md";
import { FaQuestionCircle } from "react-icons/fa";
import { getVersionedImage } from "@/lib/images";
import { MdOutlineSportsScore, MdSports } from "react-icons/md";
import { TbBrackets, TbTournament } from "react-icons/tb";
import { MdKeyboardArrowDown, MdKeyboardArrowRight } from "react-icons/md";
import { useSpecialGameLinks, type SpecialGameLink } from "@/hooks/useSpecialGameLinks";

const UserProfileButton: React.FC<{ name: string }> = ({ name }) => {
  return (
    <Link
      href="/profile"
      className="py-1 px-3 text-xs md:text-sm hover:text-blue-400 border rounded-lg border-blue-600 hover:border-blue-400 text-blue-600"
    >
      Welcome, {name.split(" ")[0]}!
    </Link>
  );
};

const NavBar: React.FC = () => {
  const filtersContext = useContext(FiltersContext);
  const { resetFilters } = filtersContext;
  const [isClick, setisClick] = useState(false);
  const { viewer, loading } = useSession();
  const { isLight, toggleTheme } = useLightTheme();
  const { collapsed, onToggleCollapse } = useNavbar()
   

  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href.startsWith("http")) return false;
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  };

  const rowBase = "transition-all flex items-center rounded-md";
  const baseLink = `${rowBase} p-2`;
  const hoverLink = "hover:bg-slate-300 dark:hover:bg-slate-800";
  const activeLink = "bg-blue-600 text-yellow-500 text-white dark:bg-slate-800 dark:text-yellow-500 font-semibold";

  const homeActive = isActive("/");

  // The Special Games group: open on its own pages until the chevron says otherwise.
  const [groupPicked, setGroupPicked] = useState<boolean | null>(null);
  const groupOpen = groupPicked ?? (isActive("/special-games") || isActive("/tournaments"));
  const events = useSpecialGameLinks(groupOpen);
  const groupToggle = {
    type: "button" as const,
    "aria-expanded": groupOpen,
    "aria-label": `${groupOpen ? "Hide" : "Show"} this season's special games`,
    onClick: () => setGroupPicked(!groupOpen),
  };
  const newMark = (
    <span className="shrink-0 text-[10px] leading-4 font-bold px-2 rounded-full border text-blue-700 bg-blue-100 border-blue-200 dark:text-blue-200 dark:bg-blue-900/50 dark:border-blue-400/20">
      NEW
    </span>
  );
  /** The page shown is this event's. Every tournament shares /tournaments, so one is marked only when it is the only one. */
  const eventActive = (event: SpecialGameLink) =>
    event.kind === "meet"
      ? pathname === event.href
      : pathname === "/tournaments" && events?.filter((e) => e.kind === "tournament").length === 1;

  const toggleNavbar = () => {
    setisClick(!isClick);
  };

  const turnMenuOff = () => {
    setisClick(false);
    resetFilters();
  };

  const links = [
    { href: "/hub", text: "Hub", icon: <LuLayoutDashboard /> },
    { href: "/", text: "Leaderboard", icon: <MdOutlineLeaderboard /> },
    { href: "/games", text: "Games", icon: <MdSports /> },
    { href: "/brackets", text: "Playoff Brackets", icon: <TbBrackets /> },
    // Meets and tournaments; a tournament's bracket page (/tournaments) keeps it lit.
    // A group: it opens to list the season's events (useSpecialGameLinks).
    { href: "/special-games", text: "Special Games", icon: <TbTournament />, also: "/tournaments", group: true },
    { href: "/about-us", text: "About Us", icon: <IoInformationCircleOutline /> },
    { href: "/about-sports", text: "About Sports", icon: <MdOutlineSportsScore /> },
    { href: "/faq", text: "FAQ", icon: <FaQuestionCircle /> },
    { href: "https://yaleims.canny.io", text: "Feedback", icon: <VscFeedback /> },
  ];
  const widthClass = collapsed ? "md:w-[5%]" : "md:w-[16%]";

  return (
    <nav className={`transition-all duration-200 ${collapsed ? 'mg:p-2' : 'mg:p-5'} p-2 z-50 items-center ${widthClass} md:h-full w-full fixed backdrop-blur-sm bg-white/50 dark:bg-black/50`}>
      <div className={`md:flex md:flex-col justify-between h-full ${collapsed ? "items-center" : "items-left"} hidden`}>
        <div className="text-base pb-10 flex flex-row justify-between ">
            {collapsed ? <Image className="pt-6" src={getVersionedImage("/favicon.ico")} width={40} height={40} alt="Logo"/> :
            <Image 
              src={getVersionedImage("/LOGO.png")}
              width={130} 
              height={130} 
              alt="YALE IMS"
            />}
        </div>
        
        <div className={`flex mp:text-base text-sm flex-col space-y-1 ${collapsed ? "items-center" : "items-left"}`}>
          {links.map((link) => {
            const active = isActive(link.href) || (!!link.also && isActive(link.also));
            if (link.group && !collapsed) {
              return (
                <div key={link.href} className="flex flex-col">
                  <div className={`${rowBase} ${active ? activeLink : hoverLink}`}>
                    <Link href={link.href} className="flex items-center flex-1 min-w-0 py-2 pl-2" onClick={resetFilters}>
                      <span className="mp:pr-2 pr-1">{link.icon}</span>
                      {link.text}
                    </Link>
                    <button {...groupToggle} aria-controls="special-games-menu" className="self-stretch px-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10">
                      {groupOpen ? <MdKeyboardArrowDown size={18} /> : <MdKeyboardArrowRight size={18} />}
                    </button>
                  </div>
                  {groupOpen && (
                    <div id="special-games-menu" className="mt-1 ml-4 pl-2 flex flex-col gap-0.5 border-l border-blue-300 dark:border-blue-400/30 text-[13px] leading-snug">
                      {events === null && <span className="p-2 text-gray-500 dark:text-gray-400 animate-pulse">Loading…</span>}
                      {events?.map((event) => (
                        <Link
                          key={event.href}
                          href={event.href}
                          onClick={resetFilters}
                          aria-current={eventActive(event) ? "page" : undefined}
                          className={`${rowBase} justify-between gap-2 p-2 ${
                            eventActive(event) ? "bg-blue-100 dark:bg-slate-800 font-semibold text-gray-900 dark:text-white" : hoverLink
                          }`}
                        >
                          {event.text}
                          {event.isNew && newMark}
                        </Link>
                      ))}
                      <Link href={link.href} onClick={resetFilters} className="p-2 font-semibold text-blue-700 dark:text-blue-300 hover:underline">
                        All Special Games →
                      </Link>
                    </div>
                  )}
                </div>
              );
            }
            return (
            <Link
              key={link.href}
              href={link.href}
              className={`${baseLink} ${active ? activeLink : hoverLink}`}
              onClick={resetFilters}
              target={link.text === "Feedback" ? "_blank" : ""}
            >
              {collapsed ? 
                <span className="text-lg">{link.icon}</span> : 
                <>
                  <span className="mp:pr-2 pr-1">{link.icon}</span>
                  {link.text}
                </>}
            </Link>)
          })}
        </div>
        <button
          onClick={onToggleCollapse}
          className={`mb-4 p-2 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-md mt-auto ${collapsed? "items-center" : "ml-auto"}`}
          aria-label="Toggle Collapse"
        >
          {collapsed ? <MdOutlineKeyboardArrowRight size={24} /> : <MdOutlineKeyboardArrowLeft size={24} />}
        </button>
      </div>

      {/* Mobile Navbar */}
      <div
        className={`${
          isClick ? "bg-white dark:bg-black pt-4 rounded-lg" : "bg-transparent"
        } md:hidden flex items-center justify-between`}
      >
        <button onClick={toggleNavbar} className="pl-4">
          {isClick ? (
            <IoMdClose
              size={30}
              className="-pl-8 text-gray-800 dark:text-gray-100"
            />
          ) : (
            <IoIosMenu
              size={30}
              className=" text-gray-800 dark:text-gray-100"
            />
          )}
        </button>
        <div className="flex gap-4 items-center">
          <div className="items-center flex">
            {isClick ? ( 
              ""
            ) : (
              <button
                onClick={toggleTheme}
                className="rounded transition-colors"
                aria-label="Toggle Light/Dark Mode"
              >
                {isLight ? (
                  <MdOutlineLightMode
                    className="text-gray-800 hover:text-blue-600"
                    size={24}
                  />
                ) : (
                  <MdDarkMode
                    className="text-gray-100 hover:text-blue-300"
                    size={24}
                  />
                )}
              </button>
            )}
          </div>
          <div className="flex justify-between items-center">
            {!isClick ? (
              loading ? (
                <div className="animate-pulse text-gray-800 dark:text-gray-300 py-1 px-3">
                  Loading...
                </div>
              ) : viewer ? (
                <UserProfileButton name={viewer.name} />
              ) : (
                <Link
                  className={`py-1 px-3 rounded border ${
                    isLight
                      ? "border-black hover:border-gray-400 hover:text-gray-400"
                      : "border-gray-200 hover:border-gray-400  hover:text-gray-400 text-gray-100"
                  }`}
                  href={signInUrl(pathname)}
                  prefetch={false}
                >
                  Sign In
                </Link>
              )
            ) : (
              ""
            )}
          </div>
        </div>
      </div>

      {/* Harmburger Menu */}
      {isClick && (
        <div className="mg:hidden bg-white dark:bg-black flex flex-col pb-4 px-3 space-y-4 rounded-b-lg shadow-lg">
          {links.map((link, index) => {
            const row = (
              <Link
                key={index + "-second"}
                href={link.href}
                onClick={turnMenuOff}
                className="hover:text-slate-300 dark:hover:text-blue-300 flex justify-center items-center font-medium transition duration-200"
                target={link.text === "Feedback" ? "_blank" : ""}
              >
                {link.text}
              </Link>
            );
            if (!link.group) return row;
            return (
              <React.Fragment key={index + "-second"}>
                {/* The chevron hangs to the right of the centred name. */}
                <div className="relative flex justify-center items-center">
                  {row}
                  <button {...groupToggle} className="absolute left-1/2 ml-16 p-2 text-gray-700 dark:text-gray-200">
                    {groupOpen ? <MdKeyboardArrowDown size={20} /> : <MdKeyboardArrowRight size={20} />}
                  </button>
                </div>
                {groupOpen &&
                  events?.map((event) => (
                    <Link
                      key={event.href}
                      href={event.href}
                      onClick={turnMenuOff}
                      aria-current={eventActive(event) ? "page" : undefined}
                      className={`flex justify-center items-center gap-2 text-sm transition duration-200 hover:text-slate-400 dark:hover:text-blue-300 ${
                        eventActive(event) ? "font-semibold text-blue-700 dark:text-yellow-500" : "text-gray-600 dark:text-gray-300"
                      }`}
                    >
                      {event.text}
                      {event.isNew && newMark}
                    </Link>
                  ))}
              </React.Fragment>
            );
          })}
          <div>
            {loading ? (
              <div className="animate-pulse text-gray-300 text-center">
                Loading...
              </div>
            ) : viewer ? (
              <div className="flex justify-center">
                <UserProfileButton name={viewer.name} />
              </div>
            ) : (
              <Link
                className="block w-full bg-white items-cente text-center dark:bg-yellow-500 text-blue-700 dark:text-gray-900 py-2 px-4 rounded-lg font-semibold hover:bg-gray-100 dark:hover:bg-yellow-600 transition duration-200"
                href={signInUrl(pathname)}
                prefetch={false}
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};

export default NavBar;
