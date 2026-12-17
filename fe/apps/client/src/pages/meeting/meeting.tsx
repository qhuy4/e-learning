import { MeetingRoom as SharedMeetingRoom } from "@fe/components/meeting/meeting-room";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { joinMeetingRoom } from "./booking.service";

export function MeetingRoom({ meetingRoomId }: { meetingRoomId: number }) {
    const { user } = useAuth();
    return (
        <SharedMeetingRoom
            meetingRoomId={meetingRoomId}
            userName={user?.name}
            locale="vi"
            backTo="/"
            joinMeetingRoom={joinMeetingRoom}
        />
    );
}
