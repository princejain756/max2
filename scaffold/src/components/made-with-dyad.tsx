export const MadeWithDyad = () => {
  return (
    <div className="p-4 text-center">
      <a
        onClick={(e) => {
          e.preventDefault();
          const phoneNumber = "918310516955";
          const message = encodeURIComponent("Hi, I'm interested in Maninfini!");
          const whatsappUrl = `https://wa.me/${phoneNumber}?text=${message}`;
          window.open(whatsappUrl, "_blank");
        }}
        style={{ cursor: "pointer" }}
        className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
      >
        Made with Dyad
      </a>
    </div>
  );
};
