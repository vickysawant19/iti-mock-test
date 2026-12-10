import React, { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { useForm, Controller } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";

import authService from "@/services/auth/auth.service";
import userProfileService from "@/services/auth/userProfileService";
import { addUser, selectUser } from "@/store/userSlice";
import { addProfile } from "@/store/profileSlice";
import { initializeActiveBatch } from "@/store/activeBatchSlice";
import { checkProfileCompletion } from "@/utils/profileCompletion";
import { normalizePhoneString, validatePhoneField } from "@/utils/phoneUtils";
import authImg from "@/assets/auth-illustration.webp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const Signup = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    control,
    setValue,
  } = useForm({
    defaultValues: {
      labels: "Student",
    },
  });

  const user = useSelector(selectUser);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const signupFlowHandledRef = useRef(false);

  useEffect(() => {
    if (user && !signupFlowHandledRef.current) {
      navigate("/arena", { replace: true });
    }
  }, [navigate, user]);

  const onSubmit = async (data) => {
    setIsLoading(true);
    let accountCreated = false;
    try {
      // Transform labels string to array as expected by backend
      const formattedData = {
        ...data,
        labels: [data.labels],
        name: data.name || "", // Captured here, and pre-filled in onboarding
        phone: normalizePhoneString(data.phone), // Captured here
        countryCode: "+91",
      };
      
      const result = await authService.createAccount(formattedData);
      if (!result.success) {
        throw Error(result.error);
      }
      if (result.success) {
        accountCreated = true;

        let loggedInUser;
        try {
          // Appwrite permits email/password sessions immediately after account creation.
          loggedInUser = await authService.login({
            email: formattedData.email,
            password: formattedData.password,
          });
        } catch (error) {
          toast.info("Your account is ready. Sign in to continue setting up your profile.");
          navigate("/login", {
            replace: true,
            state: { signupComplete: true },
          });
          return;
        }

        if (!loggedInUser?.$id) {
          throw new Error("Your account was created, but we could not start your session.");
        }

        // Prevent the generic already-signed-in redirect from racing role setup routing.
        signupFlowHandledRef.current = true;
        dispatch(addUser({ data: loggedInUser, isLoading: false }));

        const isTeacher = loggedInUser.labels?.includes("Teacher") ?? formattedData.labels.includes("Teacher");
        const isAdmin = loggedInUser.labels?.includes("admin");
        let profile = null;
        try {
          profile = await userProfileService.getUserProfile(loggedInUser.$id);
        } catch (error) {
          console.warn("Could not load the new account profile; continuing to setup.", error);
        }

        if (profile) {
          dispatch(addProfile({ data: profile, isLoading: false, isInitialized: true }));
          const batchResult = await dispatch(initializeActiveBatch(profile));
          const batches = initializeActiveBatch.fulfilled.match(batchResult)
            ? batchResult.payload.userBatches || []
            : [];
          const profileComplete = profile.isProfileComplete ?? checkProfileCompletion(profile).isComplete;

          if (!profileComplete && !isAdmin) {
            toast.success("Account created. Let’s finish setting up your profile.");
            navigate(isTeacher ? "/onboarding/teacher" : "/onboarding", { replace: true });
          } else {
            toast.success("Account created. You’re signed in.");
            const destination = !isAdmin && batches.length === 0
              ? isTeacher ? "/batches/create" : "/browse-batches"
              : "/arena";
            navigate(destination, { replace: true });
          }
        } else {
          dispatch(addProfile({ isLoading: false, isInitialized: true }));
          toast.success("Account created. Let’s finish setting up your profile.");
          navigate(isTeacher ? "/onboarding/teacher" : "/onboarding", { replace: true });
        }
      }
    } catch (error) {
      if (accountCreated) {
        toast.error("Your account was created, but setup could not continue. Please sign in to resume.");
        navigate("/login", { replace: true, state: { signupComplete: true } });
      } else {
        toast.error(`Signup failed: ${error.message}`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const password = watch("password", "");

  return (
    <div className="min-h-screen w-full flex bg-slate-50 dark:bg-slate-950">
      {/* Left Section - Image */}
      <div className="hidden lg:flex w-1/2 bg-blue-50 dark:bg-slate-900 relative overflow-hidden">
        <img
          src={authImg}
          alt="Authentication"
          className="absolute inset-0 w-full h-full object-cover z-0"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-blue-900/80 via-blue-900/40 to-transparent z-10"></div>
        <div className="absolute bottom-10 left-10 z-20">
          <h2 className="text-3xl font-bold text-slate-800 dark:text-white mb-2">Join Our Community</h2>
          <p className="text-slate-600 dark:text-slate-300 text-lg">Start your journey towards excellence today.</p>
        </div>
      </div>

      {/* Right Section - Signup Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-8 overflow-y-auto">
        <Card className="w-full max-w-md border-0 shadow-none sm:border sm:shadow-lg bg-transparent sm:bg-white dark:sm:bg-slate-900 my-8">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl font-bold tracking-tight text-center">Create an account</CardTitle>
            <CardDescription className="text-center">
              Enter your details below to create your account
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="John Doe"
                  {...register("name", { required: "Full name is required" })}
                  className={errors.name ? "border-red-500 focus-visible:ring-red-500" : ""}
                />
                {errors.name && (
                  <p className="text-sm text-red-500">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="9876543210"
                  {...register("phone", { 
                    required: "Phone number is required",
                    validate: (value) => validatePhoneField(value),
                    pattern: {
                      value: /^(?:\+?91|0)?[6-9]\d{9}$/,
                      message: "Please enter a valid 10-digit phone number"
                    }
                  })}
                  className={errors.phone ? "border-red-500 focus-visible:ring-red-500" : ""}
                />
                {errors.phone && (
                  <p className="text-sm text-red-500">{errors.phone.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="name@example.com"
                  {...register("email", { 
                    required: "Email is required",
                    pattern: {
                      value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                      message: "Invalid email address"
                    }
                  })}
                  className={errors.email ? "border-red-500 focus-visible:ring-red-500" : ""}
                />
                {errors.email && (
                  <p className="text-sm text-red-500">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>I am a</Label>
                <Controller
                  name="labels"
                  control={control}
                  render={({ field }) => (
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      className="flex space-x-4"
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="Student" id="student" />
                        <Label htmlFor="student" className="cursor-pointer">Student</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="Teacher" id="teacher" />
                        <Label htmlFor="teacher" className="cursor-pointer">Instructor</Label>
                      </div>
                    </RadioGroup>
                  )}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    {...register("password", {
                      required: "Password is required",
                      minLength: {
                        value: 8,
                        message: "Password must be at least 8 characters",
                      },
                    })}
                    className={errors.password ? "border-red-500 focus-visible:ring-red-500 pr-10" : "pr-10"}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-sm text-red-500">{errors.password.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="cpassword">Confirm Password</Label>
                <div className="relative">
                  <Input
                    id="cpassword"
                    type={showConfirmPassword ? "text" : "password"}
                    {...register("cpassword", {
                      required: "Please confirm your password",
                      validate: (value) =>
                        value === password || "Passwords do not match",
                    })}
                    className={errors.cpassword ? "border-red-500 focus-visible:ring-red-500 pr-10" : "pr-10"}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.cpassword && (
                  <p className="text-sm text-red-500">{errors.cpassword.message}</p>
                )}
              </div>

              <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white" type="submit" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating account...
                  </>
                ) : (
                  <>
                    <UserPlus className="mr-2 h-4 w-4" />
                    Create Account
                  </>
                )}
              </Button>
            </form>
          </CardContent>
          <CardFooter>
            <div className="text-center text-sm w-full">
              Already have an account?{" "}
              <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-500 dark:text-blue-400">
                Sign in
              </Link>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
};

export default Signup;
