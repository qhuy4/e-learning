import { MeetingRoom as SharedMeetingRoom } from "@fe/components/meeting/meeting-room";
import { useAuth } from "@/features/auth/hook/useAuth";
import { joinMeetingRoom } from "./service";

export function MeetingRoom({ meetingRoomId }: { meetingRoomId: number }) {
    const { user } = useAuth();
    return (
        <SharedMeetingRoom
            meetingRoomId={meetingRoomId}
            userName={user?.name}
            locale="en"
            backTo="/bookings"
            joinMeetingRoom={joinMeetingRoom}
        />
    );
}
