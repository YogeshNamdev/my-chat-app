import { useEffect, useState } from "react";
import {
  Avatar,
  Button,
  Divider,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  Face as FaceIcon,
  AlternateEmail as UserNameIcon,
  CalendarMonth as CalendarIcon,
  Edit as EditIcon,
  Person as PersonIcon,
  PhotoCamera as PhotoCameraIcon,
} from "@mui/icons-material";
import moment from "moment";
import { transformImage } from "../../lib/features";
import { useDispatch } from "react-redux";
import { useAsyncMutation } from "../../hooks/hook";
import { useUpdateMyProfileMutation } from "../../redux/api/api";
import { userExists } from "../../redux/reducers/auth";

const Profile = ({
  user,
  editable = false,
  title = "My Profile",
  onViewMyProfile,
}) => {
  const dispatch = useDispatch();
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [updateProfile, isUpdating, updatedProfile] = useAsyncMutation(
    useUpdateMyProfileMutation
  );

  useEffect(() => {
    setName(user?.name || "");
    setBio(user?.bio || "");
    setAvatarFile(null);
    setAvatarPreview("");
  }, [user]);

  useEffect(() => {
    if (updatedProfile?.user) dispatch(userExists(updatedProfile.user));
  }, [updatedProfile, dispatch]);

  const submitHandler = async () => {
    const formData = new FormData();
    formData.append("name", name);
    formData.append("bio", bio);
    if (avatarFile) formData.append("avatar", avatarFile);

    await updateProfile("Updating profile...", formData);
    setIsEditing(false);
  };

  const avatarChangeHandler = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  return (
    <Stack
      spacing={"1.5rem"}
      direction={"column"}
      alignItems={"center"}
      sx={{
        color: "#17212b",
        bgcolor: "white",
        borderRadius: "0.5rem",
        p: "1.5rem",
        height: "100%",
        overflowY: "auto",
      }}
    >
      <Stack direction="row" alignItems="center" width="100%">
        <Typography variant="h6" fontWeight={700} flexGrow={1}>
          {title}
        </Typography>
        {editable && (
          <Button
            size="small"
            startIcon={<EditIcon />}
            onClick={() => setIsEditing((prev) => !prev)}
          >
            Edit
          </Button>
        )}
        {onViewMyProfile && (
          <Button
            size="small"
            startIcon={<PersonIcon />}
            onClick={onViewMyProfile}
          >
            Me
          </Button>
        )}
      </Stack>
      <Divider flexItem />
      <Avatar
        src={avatarPreview || transformImage(user?.avatar?.url)}
        sx={{
          width: 160,
          height: 160,
          objectFit: "contain",
          border: "4px solid #f0f4f8",
        }}
      />
      {isEditing ? (
        <Stack width="100%" spacing="1rem">
          <Button
            component="label"
            variant="outlined"
            startIcon={<PhotoCameraIcon />}
          >
            Change Photo
            <input
              type="file"
              hidden
              accept="image/*"
              onChange={avatarChangeHandler}
            />
          </Button>
          <TextField
            label="Name"
            size="small"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <TextField
            label="Bio / tagline"
            size="small"
            value={bio}
            multiline
            minRows={3}
            onChange={(e) => setBio(e.target.value)}
          />
          <Button
            variant="contained"
            onClick={submitHandler}
            disabled={isUpdating}
          >
            Save
          </Button>
        </Stack>
      ) : (
        <>
          <ProfileCard heading={"Bio"} text={user?.bio || "Available"} />
          <ProfileCard
            heading={"Username"}
            text={user?.username}
            Icon={<UserNameIcon />}
          />
          <ProfileCard heading={"Name"} text={user?.name} Icon={<FaceIcon />} />
          <ProfileCard
            heading={"Joined"}
            text={user?.createdAt ? moment(user.createdAt).fromNow() : ""}
            Icon={<CalendarIcon />}
          />
        </>
      )}
    </Stack>
  );
};

const ProfileCard = ({ text, Icon, heading }) => (
  <Stack
    direction={"row"}
    alignItems={"center"}
    spacing={"1rem"}
    color={"#17212b"}
    textAlign={"center"}
    width={"100%"}
    justifyContent={"center"}
  >
    {Icon && Icon}

    <Stack>
      <Typography variant="body1">{text}</Typography>
      <Typography color={"gray"} variant="caption">
        {heading}
      </Typography>
    </Stack>
  </Stack>
);

export default Profile;
