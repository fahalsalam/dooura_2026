import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";

export function AccessDenied() {
    return (
        <div className="flex items-center justify-center h-96">
            <Card className="w-96">
                <CardContent className="pt-6 text-center">
                    <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                    <h3 className="text-base font-semibold mb-2">Access Denied</h3>
                    <p className="text-sm text-muted-foreground">
                        Project management tools are available to administrators. Contact
                        your administrator if you need access.
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}

export default AccessDenied;
